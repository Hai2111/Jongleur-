# Builds dist\Jongleur and dist\Jongleur.zip with what Visual Studio 2022 and the Windows SDK bring along.
$ErrorActionPreference = 'Stop'; $out = "$PSScriptRoot\dist\Jongleur"; New-Item -ItemType Directory -Force -Path $out | Out-Null
$vs = (Get-ChildItem 'C:\Program Files\Microsoft Visual Studio\2022' -Directory | Select-Object -First 1).FullName
$winmd = (Get-ChildItem 'C:\Program Files (x86)\Windows Kits\10\UnionMetadata\10.*\Windows.winmd' | Sort-Object FullName | Select-Object -Last 1).FullName
$facades = 'C:\Program Files (x86)\Reference Assemblies\Microsoft\Framework\.NETFramework\v4.8\Facades'; $net = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319'
Copy-Item "$vs\Common7\IDE\PrivateAssemblies\Microsoft.Web.WebView2.Core.dll", 'C:\Program Files (x86)\Windows Kits\10\Windows Performance Toolkit\WebView2Loader.dll' $out -Force
& "$vs\MSBuild\Current\Bin\Roslyn\csc.exe" /nologo /target:winexe /platform:x64 /optimize /langversion:latest /win32icon:"$PSScriptRoot\cat.ico" /out:"$out\Jongleur.exe" /r:$winmd /r:"$facades\System.Runtime.dll" /r:"$facades\System.Runtime.InteropServices.WindowsRuntime.dll" /r:"$net\System.Runtime.WindowsRuntime.dll" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:"$out\Microsoft.Web.WebView2.Core.dll" "$PSScriptRoot\Program.cs" "$PSScriptRoot\Ear.cs" "$PSScriptRoot\Judge.cs"
if ($LASTEXITCODE) { throw "The compiler gave up ($LASTEXITCODE)" }
Copy-Item "$PSScriptRoot\web", "$PSScriptRoot\ear-model", "$PSScriptRoot\LICENSE.txt", "$PSScriptRoot\NOTICES.txt" $out -Recurse -Force
$files = Get-ChildItem $out | Where-Object Name -notin 'webview-data', 'window.txt'; $stage = "$PSScriptRoot\dist\stage\Jongleur"; Remove-Item "$PSScriptRoot\dist\stage" -Recurse -Force -ErrorAction SilentlyContinue; New-Item -ItemType Directory -Force -Path $stage | Out-Null
$files | Copy-Item -Destination $stage -Recurse; Compress-Archive "$stage" "$PSScriptRoot\dist\Jongleur.zip" -Force; Remove-Item "$PSScriptRoot\dist\stage" -Recurse -Force
