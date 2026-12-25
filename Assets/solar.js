// SPDX-License-Identifier: GPL-3.0-or-later
// Approximate declination, local solar minutes. ENU axes, latitude in radians.
export function solarDirection(day, minutes, latitude) {
  const {sin,cos,PI} = Math;
  const declination = 23.44*PI/180*sin(2*PI*(day-81)/365);
  const hour = (minutes-720)*PI/720;
  const horizontal = cos(declination)*cos(hour);
  return [
    -cos(declination)*sin(hour),
    sin(declination)*cos(latitude)-horizontal*sin(latitude),
    sin(declination)*sin(latitude)+horizontal*cos(latitude)
  ];
}
