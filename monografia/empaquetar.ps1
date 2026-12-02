$ErrorActionPreference = 'Stop'
$src = 'D:\sis257\nest_Dnc\monografia\_src'
$out = 'D:\sis257\nest_Dnc\MONOGRAFIA_DNC_actualizada.docx'

# Validar que los XML estén bien formados antes de empaquetar
foreach ($f in @('word\document.xml', 'word\styles.xml', '[Content_Types].xml', '_rels\.rels', 'word\_rels\document.xml.rels')) {
  $ruta = [System.IO.Path]::Combine($src, $f)
  $texto = [System.IO.File]::ReadAllText($ruta, [System.Text.Encoding]::UTF8)
  $null = [xml]$texto
  Write-Output "XML OK: $f"
}

if (Test-Path $out) { Remove-Item $out -Force }
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open($out, 'Create')
Get-ChildItem -Path $src -Recurse -File | ForEach-Object {
  $rel = $_.FullName.Substring($src.Length + 1).Replace('\', '/')
  [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
  Write-Output "ZIP entry: $rel"
}
$zip.Dispose()
Write-Output ("DOCX creado: " + $out + " (" + (Get-Item $out).Length + " bytes)")
