# Generate lightweight web previews only. Never modify the source photos.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = $PSScriptRoot
$source = Join-Path $root 'inhanced\images'
$dest = Join-Path $root 'assets\previews-v5\enhanced'
New-Item -ItemType Directory -Path $dest -Force | Out-Null
$metadata = [ordered]@{}
$jpegCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
    Where-Object { $_.MimeType -eq 'image/jpeg' } | Select-Object -First 1
if (-not $jpegCodec) { throw 'JPEG encoder not found.' }

foreach ($id in 1..5) {
    $inputPath = Join-Path $source "$id.png"
    $outputPath = Join-Path $dest "$id.jpg"
    if (-not (Test-Path -LiteralPath $inputPath -PathType Leaf)) { throw "Missing: $inputPath" }
    $img = $null; $bitmap = $null; $graphics = $null; $parameters = $null
    try {
        $img = [System.Drawing.Image]::FromFile($inputPath)
        # PNGs normally have no orientation metadata; respect it if present.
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
        $metadata[[string]$id] = @{
            naturalWidth = $img.Width
            naturalHeight = $img.Height
        }
        $scale = [Math]::Min(1.0, 1600.0 / [Math]::Max($img.Width, $img.Height))
        $width = [Math]::Max(1, [int][Math]::Round($img.Width * $scale))
        $height = [Math]::Max(1, [int][Math]::Round($img.Height * $scale))
        $bitmap = [System.Drawing.Bitmap]::new($width, $height)
        $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
        $graphics.Clear([System.Drawing.Color]::FromArgb(234, 243, 248))
        $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.DrawImage($img, 0, 0, $width, $height)
        $parameters = [System.Drawing.Imaging.EncoderParameters]::new(1)
        $parameters.Param[0] = [System.Drawing.Imaging.EncoderParameter]::new([System.Drawing.Imaging.Encoder]::Quality, [long]82)
        $bitmap.Save($outputPath, $jpegCodec, $parameters)
        Write-Host "Created: $outputPath"
    } finally {
        if ($parameters) { $parameters.Dispose() }
        if ($graphics) { $graphics.Dispose() }
        if ($bitmap) { $bitmap.Dispose() }
        if ($img) { $img.Dispose() }
    }
}
$jsonPath = Join-Path (Split-Path $dest -Parent) 'dimensions.json'
$metadata | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $jsonPath -Encoding UTF8
Write-Host 'Done. Full-resolution photos are unchanged.'
