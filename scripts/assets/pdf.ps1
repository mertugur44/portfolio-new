# Sertifika PDF'lerinin ilk sayfasini Windows'un kendi PDF cizicisiyle PNG yapar; ek program gerekmez.
# powershell -File scripts/assets/pdf.ps1 <cikis-klasoru>   (sonra: build.py <ayni-klasor> certificates)
param([Parameter(Mandatory)][string]$Out, [int]$Width = 3000)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
[void][Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType = WindowsRuntime]
[void][Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
$tasks = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 }
$typed = ($tasks | Where-Object { $_.IsGenericMethod -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
$plain = ($tasks | Where-Object { -not $_.IsGenericMethod -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' })[0]
function Wait-Result($op, $type) { $t = $typed.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(); $t.Result }
New-Item -ItemType Directory -Force $Out | Out-Null
$Out = (Resolve-Path $Out).Path
$src = (Resolve-Path (Join-Path $PSScriptRoot '..\..\gorseller')).Path
$names = [ordered]@{ ibm = 'IBM*.pdf'; oracle = 'Oracle*.pdf'; cisco = 'Cisco*.pdf'; sap = 'SAP*.pdf'; hp = 'HP*.pdf' }
foreach ($id in $names.Keys) {
  $file = Get-ChildItem $src -Filter $names[$id] | Select-Object -First 1
  if (-not $file) { throw "PDF yok: $($names[$id])" }
  $pdf = Wait-Result ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync((Wait-Result ([Windows.Storage.StorageFile]::GetFileFromPathAsync($file.FullName)) ([Windows.Storage.StorageFile])))) ([Windows.Data.Pdf.PdfDocument])
  $opt = New-Object Windows.Data.Pdf.PdfPageRenderOptions
  $opt.DestinationWidth = $Width
  $mem = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
  $plain.Invoke($null, @($pdf.GetPage(0).RenderToStreamAsync($mem, $opt))).Wait()
  $to = [IO.File]::Create((Join-Path $Out "cert-$id.png"))
  [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($mem.GetInputStreamAt(0)).CopyTo($to)
  $to.Close()
}
