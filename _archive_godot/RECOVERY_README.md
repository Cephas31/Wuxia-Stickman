# Wuxia Combat — v0.7.2 recovered Godot source

Recovered from the supplied Wuxia-Android-v072.apk. The original shipped project used Godot 4.7.2 stable (as identified by GDRE Tools v2.7.4). The editable source was imported and tested with Godot 4.8 stable, using GL Compatibility rendering.

## Open the project
1. Extract this archive into a local folder.
2. Open Godot Project Manager and import `project.godot` within the Wuxia folder.
3. Run the main scene (F6 or F5 for the project).
4. Optional automated self-test: `godot --headless --path . -- --self-test`.

## Recovered material
- 21 editable GDScript files, including combat, pose, fighter, motion and foot systems and 16 check scripts.
- Main scene, project configuration, shader, arena images, action icons, contact shadow, battle music and 10 sound effects.
- All 45 resource conversions reported successful. 13 assets were recovered from lossy imported representations rather than their original authoring files.

## Limitations
The original uncompiled authoring project was not available. Decompiled code does not preserve comments or exact formatting; source artwork/audio may differ from the pre-import masters. Original export presets and Android signing credentials are not recovered. A new APK must be exported and tested on a physical device separately. No gameplay modifications were made intentionally during recovery. The separate runtime backup contains the original packaged Godot assets from the APK, not editable source.

Automated test output is included in RECOVERY_TESTS.txt. Three standalone check scripts report resource cleanup warnings/errors on exit despite passing their assertions; this has not been diagnosed. Visual and Android device testing have not been performed.
