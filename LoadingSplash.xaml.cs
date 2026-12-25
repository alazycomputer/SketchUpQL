// SPDX-License-Identifier: GPL-3.0-or-later
using System.Windows.Controls;

namespace QuickLook.Plugin.SketchUpQL
{
    public partial class LoadingSplash : StackPanel
    {
        public LoadingSplash()
        {
            InitializeComponent();
            LoadingLabel.Text = PreviewLanguage.Starting;
        }
    }
}
