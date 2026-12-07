param([string]$InputFile = "$PSScriptRoot\..\test-results\word-qa\diary.docx")
$ErrorActionPreference = 'Stop'
$file = (Resolve-Path -LiteralPath $InputFile).Path
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$document = $null
try {
    $document = $word.Documents.Open($file, $false, $true)
    $document.ActiveWindow.View.Type = 3
    $word.Options.Pagination = $true
    $document.ActiveWindow.View.Zoom.Percentage = 10
    $document.Range(0, 0).Select()
    $document.Repaginate()
    Start-Sleep -Seconds 2
    $pages = $document.ComputeStatistics(2)
    if ($pages -lt 1) { throw 'Word produced no pages' }
    Add-Type -AssemblyName System.Drawing
    $document.ActiveWindow.View.Type = 3
    for ($i = 1; $i -le $pages; $i++) {
        $bits = $document.ActiveWindow.Panes.Item(1).Pages.Item($i).EnhMetaFileBits
        $stream = New-Object System.IO.MemoryStream(,([byte[]]$bits))
        $metafile = [System.Drawing.Imaging.Metafile]::new($stream)
        $bitmap = [System.Drawing.Bitmap]::new(1190, 1684)
        $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
        $graphics.Clear([System.Drawing.Color]::White)
        $graphics.DrawImage($metafile, [System.Drawing.Rectangle]::new(0, 0, 1190, 1684))
        $graphics.Dispose()
        $png = Join-Path ([System.IO.Path]::GetDirectoryName($file)) "page-$i.png"
        $bitmap.Save($png, [System.Drawing.Imaging.ImageFormat]::Png)
        $bitmap.Dispose()
        $metafile.Dispose()
        $stream.Dispose()
    }
    Write-Output "Word opened and rendered $pages page(s) beside $file"
} finally {
    if ($null -ne $document) { $document.Close(0); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($document) }
    $word.Quit()
    [void][Runtime.InteropServices.Marshal]::ReleaseComObject($word)
}
