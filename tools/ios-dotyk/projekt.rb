# Tworzy osobny projekt z testem dotyku. Projekt aplikacji i wydanie zostają bez zmian.
require 'xcodeproj'
project = Xcodeproj::Project.new('Dotyk.xcodeproj')
target = project.new_target(:ui_test_bundle, 'DotykUITests', :ios, '16.0', nil, :swift)
target.add_file_references([project.main_group.new_file('DotykUITests.swift')])
target.build_configurations.each do |config|
  config.build_settings.merge!(
    'PRODUCT_NAME' => 'DotykUITests',
    'PRODUCT_BUNDLE_IDENTIFIER' => 'pl.knoflow.vitaup.dotyk',
    'GENERATE_INFOPLIST_FILE' => 'YES',
    'SWIFT_VERSION' => '5.0',
    'TARGETED_DEVICE_FAMILY' => '1',
    'CODE_SIGNING_ALLOWED' => 'NO'
  )
end
project.save
scheme = Xcodeproj::XCScheme.new
scheme.add_build_target(target)
scheme.add_test_target(target)
scheme.save_as(project.path, 'Dotyk')
