# Start de dagelijkse community-run van het ScreenLimit-team.
Set-Location -Path $PSScriptRoot
"===== Dagrun $(Get-Date -Format 'yyyy-MM-dd HH:mm') =====" | Out-File -FilePath "output\run.log" -Append -Encoding utf8
claude -p --agent growth-director "Dagrun" 2>&1 | Out-File -FilePath "output\run.log" -Append -Encoding utf8
