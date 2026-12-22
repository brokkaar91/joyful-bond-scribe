Pod::Spec.new do |s|
  s.name             = 'ScreenTimeNative'
  s.version          = '0.1.0'
  s.summary          = 'ScreenLimit on Apple\'s Screen Time API'
  s.license          = 'UNLICENSED'
  s.author           = 'ScreenLimit'
  s.homepage         = 'https://getscreenlimit.com'
  s.platforms        = { :ios => '26.5' }
  s.swift_version    = '5.9'
  s.source           = { :path => '.' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  # Shared/ also goes into the three extensions (plugin/withScreenTimeNative.js).
  s.source_files = '**/*.swift'
end
