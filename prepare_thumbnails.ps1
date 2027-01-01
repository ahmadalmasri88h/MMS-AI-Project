# Generate lightweight gallery thumbnails from the supplied image files.
# Original and enhanced photos are not modified.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = $PSScriptRoot
$groups = @(
    @{ Name = 'original'; Input = 'original\images'; Ext = '.jpg' },
    @{ Name = 'enhanced'; Input = 'inhanced\images'; Ext = '.png' }
)
foreach ($group in $groups) {
    $source = Join-Path $root $group.Input
    $dest = Join-Path $root ('assets\thumbnails-v5\' + $group.Name)
    if (-not (Test-Path -LiteralPath $source)) {
        Write-Warning "Missing source folder: $source"
        continue
    }
    New-Item -ItemType Directory -Path $dest -Force | Out-Null
    Get-ChildItem -LiteralPath $source -File | Where-Object { $_.Extension -ieq $group.Ext -and $_.BaseName -match '^[1-5]$' } | ForEach-Object {
        $path = $_.FullName
        $thumb = Join-Path $dest ($_.BaseName + '.jpg')
        $img = $null
        $bitmap = $null
        $graphics = $null
        try {
            $img = [System.Drawing.Image]::FromFile($path)
            try {
                if ($img.PropertyIdList -contains 274) {
                    $orientation = [BitConverter]::ToUInt16($img.GetPropertyItem(274).Value, 0)
                    $flip = switch ($orientation) {
                        2 { [System.Drawing.RotateFlipType]::RotateNoneFlipX }
                        3 { [System.Drawing.RotateFlipType]::Rotate180FlipNone }
                        4 { [System.Drawing.RotateFlipType]::RotateNoneFlipY }
                        5 { [System.Drawing.RotateFlipType]::Rotate90FlipX }
                        6 { [System.Drawing.RotateFlipType]::Rotate90FlipNone }
                        7 { [System.Drawing.RotateFlipType]::Rotate270FlipX }
                        8 { [System.Drawing.RotateFlipType]::Rotate270FlipNone }
                        default { [System.Drawing.RotateFlipType]::RotateNoneFlipNone }
                    }
                    $img.RotateFlip($flip)
                }
            } catch {}
            $scale = [Math]::Min(1.0, 220.0 / [Math]::Max($img.Width, $img.Height))
            $width = [Math]::Max(1, [int][Math]::Round($img.Width * $scale))
            $height = [Math]::Max(1, [int][Math]::Round($img.Height * $scale))
            $bitmap = [System.Drawing.Bitmap]::new($width, $height)
            $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
            $graphics.Clear([System.Drawing.Color]::FromArgb(234, 243, 248))
            $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $graphics.DrawImage($img, 0, 0, $width, $height)
            $bitmap.Save($thumb, [System.Drawing.Imaging.ImageFormat]::Jpeg)
            Write-Host "Created: $thumb"
        } catch {
            Write-Warning "Could not create thumbnail for $path : $($_.Exception.Message)"
        } finally {
            if ($graphics) { $graphics.Dispose() }
            if ($bitmap) { $bitmap.Dispose() }
            if ($img) { $img.Dispose() }
        }
    }
}
Write-Host 'Done. Refresh your browser.'
