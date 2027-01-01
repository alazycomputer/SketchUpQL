using System;
using System.IO;
using System.Net.Http;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using System.Threading.Tasks;

namespace QuickLook.Plugin.SketchUpQL
{
    internal static class PluginUpdates
    {
        internal static readonly Version Installed = new Version(
            typeof(PluginUpdates).Assembly.GetName().Version.ToString(3));
        private const string Latest = "https://api.github.com/repos/alazycomputer/SketchUpQL/releases/latest";
        private const string Releases = "https://github.com/alazycomputer/SketchUpQL/releases/tag/";
        private static readonly object Gate = new object();
        private static Task<Version> pending;
        private static DateTime nextCheck;

        [DataContract]
        private sealed class Release
        {
            [DataMember(Name = "tag_name")] public string Tag { get; set; }
            [DataMember(Name = "draft")] public bool Draft { get; set; }
            [DataMember(Name = "prerelease")] public bool Prerelease { get; set; }
            [DataMember(Name = "assets")] public Asset[] Assets { get; set; }
        }

        [DataContract]
        private sealed class Asset
        {
            [DataMember(Name = "name")] public string Name { get; set; }
        }

        internal static Version FindUpdate(Stream payload, Version installed)
        {
            var release = (Release)new DataContractJsonSerializer(typeof(Release)).ReadObject(payload);
            Version version;
            if (release == null || release.Draft || release.Prerelease || release.Assets == null ||
                release.Tag == null || !release.Tag.StartsWith("v", StringComparison.Ordinal) ||
                !Version.TryParse(release.Tag.Substring(1), out version) ||
                version.Build < 0 || version.Revision >= 0 || "v" + version != release.Tag ||
                version <= installed) return null;
            var name = "QuickLook.Plugin.SketchUpQL_" + release.Tag + ".qlplugin";
            return Array.Exists(release.Assets, a => a?.Name == name) ? version : null;
        }

        internal static string ReleaseUrl(Version version) => Releases + "v" + version;

        internal static Task<Version> CheckAsync()
        {
            if (Environment.GetEnvironmentVariable("SKETCHUPQL_DISABLE_UPDATE_CHECK") == "1")
                return Task.FromResult<Version>(null);
            lock (Gate)
            {
                if (pending == null || (pending.IsCompleted && DateTime.UtcNow >= nextCheck))
                    pending = Task.Run(FetchAsync);
                return pending;
            }
        }

        private static async Task<Version> FetchAsync()
        {
            try
            {
                using (var client = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false }))
                {
                    client.Timeout = TimeSpan.FromSeconds(6);
                    client.MaxResponseContentBufferSize = 512 * 1024;
                    client.DefaultRequestHeaders.UserAgent.ParseAdd("SketchUpQL/" + Installed);
                    using (var response = await client.GetAsync(Latest).ConfigureAwait(false))
                    using (var data = await response.EnsureSuccessStatusCode().Content.ReadAsStreamAsync().ConfigureAwait(false))
                    {
                        var update = FindUpdate(data, Installed);
                        lock (Gate) nextCheck = DateTime.UtcNow.AddHours(6);
                        return update;
                    }
                }
            }
            catch (Exception)
            {
                // Offline and rate-limited previews must not interrupt model loading.
                lock (Gate) nextCheck = DateTime.UtcNow.AddMinutes(30);
                return null;
            }
        }
    }
}
