# Start de wekelijkse run van het ScreenLimit-team.
Set-Location -Path $PSScriptRoot
"===== Weekstart $(Get-Date -Format 'yyyy-MM-dd HH:mm') =====" | Out-File -FilePath "output\run.log" -Append -Encoding utf8
claude -p --agent growth-director "Weekstart" 2>&1 | Out-File -FilePath "output\run.log" -Append -Encoding utf8
