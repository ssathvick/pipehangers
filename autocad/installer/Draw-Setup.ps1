# Produce WiX wizard controls from the same version as the plug-in.
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$version=([xml](Get-Content -LiteralPath "$PSScriptRoot/../PHSLink.csproj" -Raw)).Project.PropertyGroup.Version
function New-WizardPanel([string]$file,[int]$height) {
    $panel=[Drawing.Bitmap]::new(493,$height,[Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $g=[Drawing.Graphics]::FromImage($panel)
    $teal=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(74,212,190))
    $navy=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(14,41,63))
    $blue=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(194,222,235))
    $light=[Drawing.Pen]::new($blue,1)
    $spring=[Drawing.Pen]::new($teal,2)
    $grid=[Drawing.Pen]::new([Drawing.Color]::FromArgb(23,56,78),1)
    $title=[Drawing.Font]::new('Segoe UI',24,[Drawing.FontStyle]::Bold,[Drawing.GraphicsUnit]::Pixel)
    $small=[Drawing.Font]::new('Segoe UI',11,[Drawing.FontStyle]::Bold,[Drawing.GraphicsUnit]::Pixel)
    try {
        $g.Clear([Drawing.Color]::White)
        $g.SmoothingMode='AntiAlias'
        $g.TextRenderingHint='AntiAliasGridFit'
        if($height -gt 60){
            $g.FillRectangle($navy,0,0,161,$height)
            $g.FillRectangle($teal,0,0,161,4)
            $g.DrawString('PHS',$title,[Drawing.Brushes]::White,15,17)
            $g.DrawString('Link',$title,$teal,74,17)
            $g.DrawString('AUTOCAD   /   2026',$small,$blue,18,50)
            for($i=0;$i -le 160;$i+=16){$g.DrawLine($grid,$i,77,$i,269)}
            for($i=77;$i -le 269;$i+=16){$g.DrawLine($grid,0,$i,160,$i)}
            $g.DrawRectangle($light,20,90,120,10)
            $g.DrawLine($light,20,95,140,95)
            $g.DrawRectangle($light,58,100,44,64)
            $g.DrawRectangle($light,63,100,34,64)
            for($i=105;$i -le 155;$i+=10){$g.DrawLine($spring,66,$i,94,($i+5))}
            $g.DrawLine($light,78,164,78,209)
            $g.DrawLine($light,82,164,82,209)
            $g.DrawRectangle($light,73,205,14,5)
            $g.DrawEllipse($spring,56,210,48,48)
            $g.DrawEllipse($light,61,215,38,38)
            $g.DrawLine($light,45,234,115,234)
            $g.DrawLine($light,80,201,80,267)
            $g.DrawString("PHS CAD    /    $version",$small,$blue,18,281)
        }else{
            $g.FillRectangle($navy,378,0,115,$height)
            $g.FillRectangle($teal,378,0,4,$height)
            $g.DrawString('PHS LINK',$small,[Drawing.Brushes]::White,398,11)
            $g.DrawString("DWG   /   $version",$small,$teal,398,29)
        }
        $panel.Save("$PSScriptRoot/$file",[Drawing.Imaging.ImageFormat]::Bmp)
    } finally {
        foreach($resource in @($title,$small,$grid,$spring,$light,$blue,$teal,$navy,$g,$panel)){$resource.Dispose()}
    }
}
New-WizardPanel 'Welcome.bmp' 312
New-WizardPanel 'Banner.bmp' 58
