# Where is this PC? Windows knows it when location is on in its own settings. Prints: latitude longitude metres, or a word why not.
Add-Type -AssemblyName System.Device
$w = New-Object System.Device.Location.GeoCoordinateWatcher ([System.Device.Location.GeoPositionAccuracy]::High)
[void]$w.TryStart($true, [TimeSpan]::FromMilliseconds(1500))
$until = (Get-Date).AddSeconds(7)
while ((Get-Date) -lt $until -and $w.Permission -ne 'Denied' -and ($w.Status -ne 'Ready' -or $w.Position.Location.IsUnknown)) { Start-Sleep -Milliseconds 100 }
$p = $w.Position.Location; $c = [Globalization.CultureInfo]::InvariantCulture
if ($w.Permission -eq 'Denied') { 'off' } elseif ($p.IsUnknown) { 'unknown' } else { '{0} {1} {2}' -f $p.Latitude.ToString('F5', $c), $p.Longitude.ToString('F5', $c), [int]$p.HorizontalAccuracy }
$w.Stop()
