extends Node2D

const Styles = preload("res://Fighters.gd")
const Foot = preload("res://Foot.gd")
const CombatPoses = preload("res://CombatPoses.gd")
const Motion = preload("res://Motion.gd")
const FLOOR = 505.0
const LEFT_EDGE = 65.0
const RIGHT_EDGE = 2495.0
const HOLD_SECONDS = 0.38
const MAX_HP = 350.0
const INK = Color("#ead6a5")
const RUST = Color("#804a40")
const MOVES = [
	{"name": "Jab", "limb": "hand", "duration": 0.25, "power": 6, "cost": 3, "tip": Vector2(82, -64), "reaction": "head", "push": 130}, 
	{"name": "Cross", "limb": "hand", "duration": 0.3, "power": 9, "cost": 5, "tip": Vector2(88, -54), "reaction": "stagger", "push": 200, "rear": true}, 
	{"name": "Hook", "limb": "hand", "duration": 0.34, "power": 11, "cost": 6, "tip": Vector2(69, -69), "reaction": "twist", "push": 175}, 
	{"name": "Front kick", "limb": "foot", "duration": 0.36, "power": 12, "cost": 9, "tip": Vector2(96, -18), "reaction": "body", "push": 230}, 
	{"name": "Roundhouse", "limb": "foot", "duration": 0.41, "power": 14, "cost": 11, "tip": Vector2(87, -43), "reaction": "twist", "push": 270, "rear": true}, 
	{"name": "Side kick", "limb": "foot", "duration": 0.43, "power": 15, "cost": 12, "tip": Vector2(98, -23), "reaction": "stagger", "push": 315}, 
	{"name": "Uppercut", "limb": "hand", "duration": 0.38, "power": 13, "cost": 14, "tip": Vector2(60, -83), "reaction": "launch", "push": 125}, 
	{"name": "Palm strike", "limb": "hand", "duration": 0.34, "power": 12, "cost": 13, "tip": Vector2(91, -44), "reaction": "stagger", "push": 340}, 
	{"name": "Sweep", "limb": "foot", "duration": 0.45, "power": 10, "cost": 10, "tip": Vector2(92, 46), "reaction": "fall", "push": 180}, 
	{"name": "Flying kick", "limb": "foot", "duration": 0.4, "power": 16, "cost": 15, "tip": Vector2(104, -35), "reaction": "launch", "push": 280}, 
	{"name": "Low body punch", "limb": "hand", "duration": 0.32, "power": 9, "cost": 5, "tip": Vector2(85, -16), "reaction": "body", "push": 145}, 
	{"name": "Rising knee finisher", "limb": "foot", "duration": 0.52, "power": 27, "cost": 0, "tip": Vector2(49, -70), "reaction": "launch", "push": 610}, 
	{"name": "High upper kick", "limb": "foot", "duration": 0.47, "power": 16, "cost": 13, "tip": Vector2(78, -76), "reaction": "twist", "push": 310}, 
	{"name": "Wuxia sky-rider kick", "limb": "foot", "duration": 0.78, "power": 24, "cost": 22, "tip": Vector2(105, -65), "reaction": "launch", "push": 470}, 
	{"name": "Driving elbow", "limb": "hand", "duration": 0.32, "power": 13, "cost": 9, "reaction": "body", "push": 190}, 
	{"name": "Twin dragon palms", "limb": "hand", "duration": 0.43, "power": 25, "cost": 16, "reaction": "launch", "push": 520}, 
	{"name": "Spinning heel finisher", "limb": "foot", "duration": 0.55, "power": 24, "cost": 16, "reaction": "launch", "push": 570}, 
	{"name": "Heavenly axe descent", "limb": "foot", "duration": 0.68, "power": 32, "cost": 20, "reaction": "fall", "push": 140}
]
var fighters = []
var camera_x = 0.0
var holds = {}
var input_clock = 0.0
var last_tap = {}
var tap_count = {}
var combo_help = "Hold Punch: palm  •  Hold Kick: sky-rider  •  Dash ×2: burst  •  Punch ×3: chain"
var enemies_defeated = 0
var attack_history = []

var style_choice = 0
var enemy_choice = 2
var arena_choice = 0
var selected_mode = 0
var arena_names = ["Cloud Temple", "Blossom Courtyard", "Silver Lake"]
var mode_names = ["Sparring", "Practice", "Watch AI", "Tournament", "Survival"]
var wins = 0
var xp = 0
var best_survival = 0
var stage = 1
var campaign_active = false
var campaign_next = false
var survival_hp = 350.0
var selection_summary: Label
var style_menu: OptionButton
var opponent_menu: OptionButton
var arena_menu: OptionButton
var impact_rings = []
var power_waves = []
var arena_canvas: Node2D
var arena_title: Label
var training_review = false

var running = false
var over = false
var watch = false
var practice = false
var partner = "Stationary"
var difficulty = 1
var aggression = 0.65
var phase = 0.0
var hits = 0
var parries = 0
var trades = 0
const ROUND_SECONDS = 120.0
var round_remaining = ROUND_SECONDS
var round_result = ""
var blood_particles = []
var timer_label: Label
var clock = 0.0
var freeze = 0.0
var shake = 0.0
var effects = []
var trails = []
var touches = {}
var stick_id = -1
var stick = Vector2.ZERO
var guard_held = false
var mouse_guard = false
var joystick_center = Vector2(120, 573)
var arena_art = []
var button_art = {}
var soft_shadow: Texture2D
var visual_time = 0.0
var controls = {}
var control_scale = 1.0
var editing = false
var edit_target = ""
var edit_offset = Vector2.ZERO
var sound_enabled = true
var music_enabled = true
var music_level = 0.35
var music: AudioStreamPlayer
var vibration_enabled = false
var shake_enabled = true
var battery = false
var audio: AudioStreamPlayer
var sound_bank = {}
var sound_players = []
var sound_cursor = 0
var config = ConfigFile.new()
var status_label: Label
var health_labels = []
var overlay: PanelContainer
var overlay_title: Label
var start_button: Button
var settings_panel: PanelContainer
var pause_button: Button
var menu_mode: OptionButton
var menu_partner: OptionButton
var status_time = 0.0
var best_combo = 0
var combo = 0
var combo_timer = 0.0
var challenge_goal = 3
var challenge_cleared = 0
var challenge: Label
var headless_test = false
var ko_time = 0.0
var match_expected_seconds = 120.0
var special_refill_seconds = 60.0
var special_events = []
var motion_paths = []
var retreat_events = 0

const RETREAT_MIN_GAP = 205.0
const RETREAT_REENGAGE_DELAY = 0.85
const SPECIAL_SEQUENCE = [10, 1, 2, 5, 6, 16]
const THUNDER_SEQUENCE = [0, 1, 14, 4, 15]
const HEAVEN_SEQUENCE = [6, 9, 13, 9, 17]
const SPECIAL_DAMAGE = [[15, 15, 16, 17, 17, 24], [20, 20, 22, 25, 43], [24, 25, 28, 27, 72]]
const SPECIAL_NAMES = ["Six Fists of Fury", "Thunder Dragon", "Heavenly Dragon Descent"]
var points_label: Label
var super_label: Label
var carried_points = 0
var carried_milestone = 0
var super_flashes = []


func _ready():
	get_tree().auto_accept_quit = true
	control_defaults()
	load_settings()
	make_audio()
	soft_shadow = load("res://art/contact_shadow.png")
	for i in range(3):
		arena_art.append(load("res://art/arena" + str(i) + ".jpg"))
	for key in ["Punch", "Kick", "Dash", "Jump", "Sweep", "Super1", "Super2"]:
		button_art[key] = load("res://art/" + key + ".png")
	arena_canvas = Node2D.new()
	arena_canvas.z_index = -2
	add_child(arena_canvas)
	arena_canvas.draw.connect( func(): draw_arena_on(arena_canvas))
	create_ui()
	reset_match()
	if arena_canvas: arena_canvas.queue_redraw()
	refresh_selection()
	update_labels()
	headless_test = "--self-test" in OS.get_cmdline_user_args()
	if headless_test:
		call_deferred("self_test")

func control_defaults():
	controls = {
		"Punch": Vector2(1201, 638), "Kick": Vector2(1086, 650), 
		"Dash": Vector2(1010, 557), "Jump": Vector2(1118, 520), "Sweep": Vector2(1215, 531), 
		"Special": Vector2(1005, 453), "Super1": Vector2(1115, 405), "Super2": Vector2(1218, 427)
	}

func load_settings():
	if config.load("user://preferences.cfg") == OK:
		sound_enabled = config.get_value("settings", "sound", true)
		music_enabled = config.get_value("settings", "music", true)
		music_level = clampf(config.get_value("settings", "music_level", 0.35), 0, 1)
		vibration_enabled = config.get_value("settings", "vibration", false)
		shake_enabled = config.get_value("settings", "shake", true)
		battery = config.get_value("settings", "battery", false)
		control_scale = config.get_value("settings", "control_scale", 1.0)
		if config.get_value("settings", "layout_version", 0) >= 3:
			joystick_center = config.get_value("settings", "joystick", joystick_center)
		best_combo = config.get_value("progress", "best_combo", 0)
		wins = config.get_value("progress", "wins", 0)
		xp = config.get_value("progress", "xp", 0)
		best_survival = config.get_value("progress", "survival", 0)
		style_choice = clampi(config.get_value("progress", "style", 0), 0, 3)
		enemy_choice = clampi(config.get_value("progress", "enemy", 2), 0, 3)
		arena_choice = clampi(config.get_value("progress", "arena", 0), 0, 2)
		difficulty = config.get_value("settings", "difficulty", 1)
		aggression = config.get_value("settings", "aggression", 0.65)
		for key in controls:
			if config.get_value("settings", "layout_version", 0) == 4:
				controls[key] = config.get_value("controls", key, controls[key])
	Engine.max_fps = 30 if battery else 60

func save_settings():
	config.set_value("settings", "music", music_enabled)
	config.set_value("settings", "music_level", music_level)
	config.set_value("settings", "layout_version", 4)
	for key in controls:
		config.set_value("controls", key, controls[key])
	for key in ["sound", "vibration", "shake", "battery", "control_scale", "joystick"]:
		var values = [sound_enabled, vibration_enabled, shake_enabled, battery, control_scale, joystick_center]
		var names = ["sound", "vibration", "shake", "battery", "control_scale", "joystick"]
		config.set_value("settings", key, values[names.find(key)])
	config.set_value("progress", "best_combo", best_combo)
	config.set_value("progress", "wins", wins)
	config.set_value("progress", "xp", xp)
	config.set_value("progress", "survival", best_survival)
	config.set_value("progress", "style", style_choice)
	config.set_value("progress", "enemy", enemy_choice)
	config.set_value("progress", "arena", arena_choice)
	config.set_value("settings", "difficulty", difficulty)
	config.set_value("settings", "aggression", aggression)
	config.save("user://preferences.cfg")

func make_audio():
	for key in ["punch", "kick", "block", "parry", "landing", "whoosh", "jump", "dash", "power", "ko"]:
		sound_bank[key] = load("res://audio/" + key + ".wav")
	for i in range(4):
		var player = AudioStreamPlayer.new()
		player.volume_db = -7
		add_child(player)
		sound_players.append(player)
	audio = sound_players[0]
	music = AudioStreamPlayer.new()
	music.stream = load("res://audio/battle.ogg")
	music.stream.loop = true
	music.volume_db = -24
	add_child(music)

func sound(frequency, _duration):
	if headless_test or not sound_enabled or sound_players.is_empty():
		return
	var key = "whoosh"
	match frequency:
		65: key = "kick"
		75: key = "landing"
		100: key = "punch"
		150: key = "block"
		200: key = "dash"
		240: key = "jump"
		680: key = "parry"
		860: key = "power"
		45: key = "ko"
	var player = sound_players[sound_cursor]
	sound_cursor = (sound_cursor + 1) % sound_players.size()
	player.stream = sound_bank[key]
	player.play()

func _process(_dt):
	if is_instance_valid(arena_canvas): arena_canvas.queue_redraw()
	if running: visual_time += _dt
	if is_instance_valid(music) and not headless_test:
		var active = music_enabled and running and not over and music_level > 0
		if active and not music.playing: music.play()
		if music.playing: music.stream_paused = not active
		music.volume_db = linear_to_db(maxf(0.001, music_level)) - 14.0
	queue_redraw()

func label(text, position, font_size = 18):
	var node = Label.new()
	node.text = text
	node.position = position
	node.add_theme_font_size_override("font_size", font_size)
	node.add_theme_color_override("font_color", Color("#f5e9cc"))
	node.add_theme_color_override("font_outline_color", Color("#171411"))
	node.add_theme_constant_override("outline_size", 5)
	return node

func ui_icon(path):
	var img = Image.new()
	var svg = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"32\" height=\"32\" viewBox=\"0 0 32 32\">" + path + "</svg>"
	img.load_svg_from_string(svg)
	return ImageTexture.create_from_image(img)

func create_ui():
	var layer = CanvasLayer.new()
	add_child(layer)
	var ui_root = Control.new()
	ui_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	ui_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var theme = Theme.new()
	theme.default_font_size = 18
	var panel_style = StyleBoxFlat.new()
	panel_style.bg_color = Color("#151c20ef")
	panel_style.border_color = Color("#b89558")
	panel_style.set_border_width_all(2)
	panel_style.set_corner_radius_all(4)
	panel_style.content_margin_left = 18
	panel_style.content_margin_right = 18
	panel_style.content_margin_top = 14
	panel_style.content_margin_bottom = 14
	theme.set_stylebox("panel", "PanelContainer", panel_style)
	for state in ["normal", "hover", "pressed", "focus"]:
		var button_style = StyleBoxFlat.new()
		button_style.bg_color = Color("#75542a") if state == "pressed" else Color("#2b302f")
		button_style.border_color = Color("#a58652")
		button_style.set_border_width_all(1)
		button_style.set_corner_radius_all(3)
		button_style.content_margin_top = 8
		button_style.content_margin_bottom = 8
		button_style.content_margin_left = 12
		button_style.content_margin_right = 12
		for type in ["Button", "OptionButton"]:
			theme.set_stylebox(state, type, button_style)
			theme.set_color("font_color", type, Color("#f0dfb8"))
			theme.set_color("font_pressed_color", type, Color.WHITE)
	ui_root.theme = theme
	layer.add_child(ui_root)
	timer_label = label("2:00", Vector2(570, 22), 32)
	timer_label.size = Vector2(140, 48)
	timer_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	ui_root.add_child(timer_label)
	points_label = label("◆  0", Vector2(480, 75), 17)
	ui_root.add_child(points_label)
	super_label = label("600", Vector2(710, 75), 16)
	ui_root.add_child(super_label)
	arena_title = label("WUXIA  /  " + arena_names[arena_choice].to_upper(), Vector2(92, 10), 16)
	ui_root.add_child(arena_title)
	for i in range(2):
		var hp = label("", Vector2(92 if i == 0 else 900, 67), 16)
		ui_root.add_child(hp)
		health_labels.append(hp)
	status_label = label("", Vector2(330, 678), 15)
	ui_root.add_child(status_label)
	challenge = label("", Vector2(30, 140), 16)
	challenge.add_theme_color_override("font_color", Color("#f7eac7"))
	ui_root.add_child(challenge)
	pause_button = Button.new()
	pause_button.icon = ui_icon("<rect x=\"8\" y=\"6\" width=\"6\" height=\"20\" rx=\"2\" fill=\"#ead6a5\"/><rect x=\"18\" y=\"6\" width=\"6\" height=\"20\" rx=\"2\" fill=\"#ead6a5\"/>")
	pause_button.text = ""
	pause_button.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pause_button.tooltip_text = "Pause"
	pause_button.position = Vector2(565, 112)
	pause_button.size = Vector2(64, 42)
	pause_button.pressed.connect(pause_game)
	ui_root.add_child(pause_button)
	var settings_button = Button.new()
	settings_button.text = ""
	settings_button.icon = ui_icon("<g stroke=\"#ead6a5\" stroke-width=\"3\" stroke-linecap=\"round\" fill=\"none\"><circle cx=\"16\" cy=\"16\" r=\"9\"/><circle cx=\"16\" cy=\"16\" r=\"3\"/><path d=\"M16 2v5M16 25v5M2 16h5M25 16h5M6 6l4 4M22 22l4 4M6 26l4-4M22 10l4-4\"/></g>")
	settings_button.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
	settings_button.tooltip_text = "Settings"
	settings_button.position = Vector2(650, 112)
	settings_button.size = Vector2(64, 42)
	settings_button.pressed.connect( func(): pause_game();overlay.hide();settings_panel.show())
	ui_root.add_child(settings_button)
	overlay = PanelContainer.new()
	overlay.position = Vector2(405, 115)
	overlay.size = Vector2(470, 480)
	ui_root.add_child(overlay)
	var box = VBoxContainer.new()
	box.add_theme_constant_override("separation", 6)
	overlay.add_child(box)
	overlay_title = label("WUXIA • Choose your fighter", Vector2.ZERO, 24)
	overlay_title.add_theme_color_override("font_color", Color("#ead6a5"))
	box.add_child(overlay_title)
	menu_mode = OptionButton.new()
	for text in mode_names:
		menu_mode.add_item(text)
	box.add_child(menu_mode)
	style_menu = OptionButton.new()
	opponent_menu = OptionButton.new()
	for style in Styles.STYLES:
		style_menu.add_item("Player • " + style.name)
		opponent_menu.add_item("Rival • " + style.name)
	style_menu.select(style_choice)
	opponent_menu.select(enemy_choice)
	style_menu.item_selected.connect( func(i): style_choice = i;refresh_selection())
	opponent_menu.item_selected.connect( func(i): enemy_choice = i;refresh_selection())
	box.add_child(style_menu)
	box.add_child(opponent_menu)
	arena_menu = OptionButton.new()
	for name in arena_names: arena_menu.add_item("Arena • " + name)
	arena_menu.select(arena_choice)
	arena_menu.item_selected.connect( func(i): arena_choice = i;arena_canvas.queue_redraw();arena_title.text = "WUXIA  /  " + arena_names[i].to_upper();refresh_selection())
	box.add_child(arena_menu)
	selection_summary = label_for_settings("")
	selection_summary.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	selection_summary.custom_minimum_size = Vector2(410, 48)
	box.add_child(selection_summary)
	refresh_selection()
	menu_partner = OptionButton.new()
	for text in ["Stationary", "Defending", "Fighting"]:
		menu_partner.add_item(text)
	box.add_child(menu_partner)
	menu_partner.disabled = true
	menu_mode.item_selected.connect( func(value): menu_partner.disabled = value != 1)
	start_button = Button.new()
	start_button.text = "Start match"
	start_button.custom_minimum_size.y = 52
	start_button.pressed.connect(start_match)
	box.add_child(start_button)
	var reset_button = Button.new()
	reset_button.text = "Return to fighter selection"
	reset_button.pressed.connect(return_to_selection)
	box.add_child(reset_button)
	build_settings(ui_root)

func build_settings(parent_node):
	settings_panel = PanelContainer.new()
	settings_panel.position = Vector2(390, 36)
	settings_panel.size = Vector2(500, 440)
	parent_node.add_child(settings_panel)
	var box = VBoxContainer.new()
	box.add_theme_constant_override("separation", 7)
	settings_panel.add_child(box)
	var settings_title = label("Mobile settings", Vector2.ZERO, 22)
	settings_title.add_theme_color_override("font_color", Color("#ead6a5"))
	box.add_child(settings_title)
	for entry in [["Sound effects", sound_enabled], ["Battle music", music_enabled], ["Vibration", vibration_enabled], ["Camera shake", shake_enabled], ["Battery saver • 30 FPS", battery]]:
		var toggle = CheckButton.new()
		toggle.text = entry[0]
		toggle.button_pressed = entry[1]
		toggle.toggled.connect( func(value): set_option(entry[0], value))
		box.add_child(toggle)
	box.add_child(label_for_settings("Music volume"))
	var music_slider = HSlider.new()
	music_slider.min_value = 0
	music_slider.max_value = 1
	music_slider.step = 0.05
	music_slider.value = music_level
	music_slider.value_changed.connect( func(value): music_level = value)
	box.add_child(music_slider)
	var ai_choice = OptionButton.new()
	for text in ["AI difficulty • easy", "AI difficulty • normal", "AI difficulty • hard"]:
		ai_choice.add_item(text)
	ai_choice.select(difficulty)
	ai_choice.item_selected.connect( func(value): difficulty = value)
	box.add_child(label_for_settings("Special refills in 60 seconds of play"))
	box.add_child(ai_choice)
	var aggression_label = label("AI aggression", Vector2.ZERO, 16)
	aggression_label.add_theme_color_override("font_color", Color("#ead6a5"))
	box.add_child(aggression_label)
	var slider = HSlider.new()
	slider.min_value = 0.2
	slider.max_value = 1.0
	slider.step = 0.05
	slider.value = aggression
	slider.value_changed.connect( func(value): aggression = value)
	box.add_child(slider)
	var size_slider = HSlider.new()
	size_slider.min_value = 0.75
	size_slider.max_value = 1.25
	size_slider.step = 0.05
	size_slider.value = control_scale
	size_slider.value_changed.connect( func(value): control_scale = value)
	var scale_label = label("Control size", Vector2.ZERO, 16)
	scale_label.add_theme_color_override("font_color", Color("#ead6a5"))
	box.add_child(scale_label)
	box.add_child(size_slider)
	var edit_button = Button.new()
	edit_button.text = "Reposition touch controls"
	edit_button.pressed.connect( func(): settings_panel.hide();overlay.hide();editing = true;announce("Drag controls, then tap Done", 60))
	box.add_child(edit_button)
	var close = Button.new()
	close.text = "Save and close"
	close.pressed.connect( func(): save_settings();settings_panel.hide();overlay.show())
	box.add_child(close)
	settings_panel.hide()

func set_option(key, value):
	match key:
		"Sound effects": sound_enabled = value
		"Battle music": music_enabled = value
		"Vibration": vibration_enabled = value
		"Camera shake": shake_enabled = value
		"Battery saver • 30 FPS":
			battery = value
			Engine.max_fps = 30 if value else 60

func make_fighter(x, direction, color):
	return {
		"x": float(x), "uid": 0, "face": direction, "color": color, "hp": MAX_HP, "max_hp": MAX_HP, "energy": 100.0, 
		"y": 0.0, "vy": 0.0, "vx": 0.0, "gait": 0.0, "walk": 0.0, "motion": {}, "knockdown": false, 
		"attack": -1, "attack_t": 0.0, "hit": false, "queue": "", "queued_direction": Vector2.ZERO, "pending_actions": [], "aerial_drive": 0.0, "indices": [0, 0, 0], 
		"stun": 0.0, "cooldown": 0.0, "reaction": "", "reaction_t": 0.0, 
		"guard": false, "parry": 0.0, "guard_cd": 0.0, 
		"think": 0.0, "plan": "approach", "last_tip": Vector2.ZERO, 
		"dash": 0.0, "dash_total": 0.18, "dash_cd": 0.0, "air_dash": false, "dodge": 0.0, 
		"land": 0.0, "wall_cd": 0.0, "flash": 0.0, 
		"points": 0, "milestone_used": 0, "special_kind": 0, "special_target": -1, "special_confirmed": false, "special_charge": 0.0, "special_crossed": false, "cross_time": 0.0, "juggle": 0.0, "focus": 0.0, "meter": 100.0, "special_stage": -1, "special_gap": 0.0, 
		"hurt_load": 0.0, "retreat": 0.0, "rest": 0.0, "charge_cd": 0.0, "attack_facing": direction, "evade": "", "evade_t": 0.0, "invulnerable": 0.0, "visual_tip": Vector2.ZERO, "pose_from": {}, "transition_elapsed": 1.0, "transition_duration": 0.1
	}

func return_to_selection():
	running = false
	campaign_active = false
	campaign_next = false
	stage = 1
	reset_match()
	start_button.text = "Start match"
	overlay_title.text = "Wuxia • Choose your fighter"
	for menu in [menu_mode, style_menu, opponent_menu, arena_menu]: menu.disabled = false
	menu_partner.disabled = menu_mode.selected != 1
	refresh_selection()
	overlay.show()

func refresh_selection():
	if is_instance_valid(selection_summary):
		if fighters.size() == 2 and not running and not over and start_button.text != "Resume":
			configure_fighters()
			fighters[0].x = 245
			fighters[1].x = 1035
			for f in fighters:
				f.motion = Motion.new_motion(f)
				f.motion.state = "guard"
		selection_summary.text = Styles.stats(style_choice).description + "\nRank " + str(1 + floori(xp / 100.0)) + "  •  XP " + str(xp) + "  •  Wins " + str(wins) + "  •  Survival " + str(best_survival)

func configure_fighters():
	for i in range(fighters.size()):
		var f = fighters[i]
		f.uid = i
		f.style = style_choice if i == 0 else (enemy_choice + i - 1) % 4
		f.stats = Styles.stats(f.style)
		f.color = Color("#17191b") if i == 0 else Color("#a71919")
		if i > 1: f.color = Color("#8d2923").lightened((i - 1) * 0.09)


func reset_match():
	fighters = [make_fighter(430, 1, INK), make_fighter(850, -1, RUST)]
	configure_fighters()
	camera_x = 0
	enemies_defeated = 0
	super_flashes.clear()
	attack_history.clear()
	freeze = 0
	shake = 0
	impact_rings.clear()
	power_waves.clear()
	over = false
	clock = 0
	round_remaining = ROUND_SECONDS
	round_result = ""
	blood_particles.clear()
	ko_time = 0
	special_events.clear()
	retreat_events = 0
	hits = 0
	combo = 0
	combo_timer = 0
	challenge_goal = 3
	challenge_cleared = 0
	effects.clear()
	trails.clear()
	motion_paths.clear()
	clear_inputs()

func start_match():
	if start_button.text == "Resume" and not over:
		overlay.hide()
		settings_panel.hide()
		running = true
		return
	if campaign_next and menu_mode.selected == selected_mode:
		stage += 1
		enemy_choice = (style_choice + stage) % 4
		opponent_menu.select(enemy_choice)
		campaign_next = false
		reset_match()
		fighters[0].points = carried_points
		fighters[0].milestone_used = carried_milestone
		if selected_mode == 4:
			fighters[0].hp = clampf(survival_hp + 65, 1, MAX_HP)
	elif over or not running:
		campaign_next = false
		stage = 1
		reset_match()
	selected_mode = menu_mode.selected
	start_button.text = "Resume"
	overlay_title.text = "Paused"
	for menu in [menu_mode, style_menu, opponent_menu, arena_menu, menu_partner]: menu.disabled = true
	campaign_active = selected_mode >= 3
	if selected_mode == 4:
		fighters[0].x = 1100
		fighters[1].x = 1500
		fighters[1].hp = 125.0 + minf(stage * 15, 125)
		fighters[1].max_hp = fighters[1].hp
		var left = make_fighter(700, 1, RUST)
		left.hp = fighters[1].hp
		left.max_hp = left.hp
		left.think = 0.35
		fighters.append(left)
		if stage >= 3:
			var third = make_fighter(1750, -1, RUST)
			third.hp = left.hp
			third.max_hp = third.hp
			third.think = 0.65
			fighters.append(third)
		camera_x = fighters[0].x - 640
	practice = selected_mode == 1
	watch = menu_mode.selected == 2
	partner = menu_partner.get_item_text(menu_partner.selected)
	overlay.hide()
	settings_panel.hide()
	configure_fighters()
	arena_canvas.queue_redraw()
	running = true
	pause_button.text = ""
	announce("Up + Punch • uppercut     Down + Punch • low punch     Hold Back • guard", 6)

func pause_game():
	clear_inputs()
	if editing:
		editing = false
		save_settings()
		pause_button.text = ""
		pause_button.icon = ui_icon("<path d=\"M11 6v20M21 6v20\" stroke=\"#ead6a5\" stroke-width=\"6\" stroke-linecap=\"round\"/>")
		overlay.show()
		return
	running = false
	if over: return
	overlay_title.text = "Paused"
	start_button.text = "Resume"
	overlay.show()

func announce(text, duration = 1.4):
	status_label.text = text
	status_time = duration

func clear_inputs():
	stick_id = -1
	stick = Vector2.ZERO
	touches.clear()
	holds.clear()
	last_tap.clear()
	tap_count.clear()
	guard_held = false
	mouse_guard = false

func _notification(what):
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT and is_instance_valid(overlay):
		pause_game()

func screen_position(position):
	return get_viewport().get_canvas_transform().affine_inverse() * position

func _input(event):
	if event is InputEventScreenTouch:
		handle_pointer(event.index, screen_position(event.position), event.pressed)
	elif event is InputEventScreenDrag:
		handle_drag(event.index, screen_position(event.position))
	elif event is InputEventMouseButton and event.device >= 0 and event.button_index == MOUSE_BUTTON_LEFT:
		handle_pointer(-2, screen_position(event.position), event.pressed)
	elif event is InputEventMouseMotion and event.device >= 0 and Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):
		handle_drag(-2, screen_position(event.position))
	elif event is InputEventKey and not event.echo:
		if event.keycode in [KEY_J, KEY_K, KEY_I]:
			var id = -100 - int(event.keycode)
			var name = {KEY_J: "Punch", KEY_K: "Kick", KEY_I: "Sweep"}[event.keycode]
			handle_pointer(id, controls[name], event.pressed)
			return
		if not event.pressed: return
		match event.keycode:
			KEY_ESCAPE, KEY_P: pause_game()
			KEY_SPACE: action(fighters[0], "jump")
			KEY_J: action(fighters[0], "Punch")
			KEY_K: action(fighters[0], "Kick")
			KEY_H: action(fighters[0], "Special")
			KEY_1: action(fighters[0], "Super1")
			KEY_2: action(fighters[0], "Super2")
			KEY_I: action(fighters[0], "Sweep")
			KEY_SHIFT: action(fighters[0], "Dash")
	elif event is InputEventJoypadButton and event.pressed:
		match event.button_index:
			JOY_BUTTON_A: action(fighters[0], "jump")
			JOY_BUTTON_X: action(fighters[0], "Punch")
			JOY_BUTTON_B: action(fighters[0], "Kick")
			JOY_BUTTON_Y: action(fighters[0], "Special")
			JOY_BUTTON_LEFT_SHOULDER: action(fighters[0], "Sweep")

func handle_pointer(id, pos, pressed):
	if not pressed:
		if id == stick_id:
			stick_id = -1
			stick = Vector2.ZERO
		holds.erase(id)
		touches.erase(id)
		guard_held = "Guard" in touches.values()
		edit_target = ""
		return
	if editing:
		for name in controls:
			if pos.distance_to(controls[name]) < 68 * control_scale:
				edit_target = name
				edit_offset = controls[name] - pos
				return
		if pos.distance_to(joystick_center) < 85:
			edit_target = "Joystick"
			edit_offset = joystick_center - pos
		return
	if not running:
		return
	if pos.distance_to(joystick_center) < 110 * control_scale and stick_id == -1:
		stick_id = id
		handle_drag(id, pos)
		return
	var hit_names = controls.keys()
	hit_names.sort_custom( func(a, b): return pos.distance_to(controls[a]) < pos.distance_to(controls[b]))
	for name in hit_names:
		if pos.distance_to(controls[name]) < control_radius(name):
			touches[id] = name
			holds[id] = {"name": name, "time": 0.0, "fired": false}
			if name == "Guard":
				guard_held = true
			else:
				var recent = input_clock - float(last_tap.get(name, -10)) < 0.27
				tap_count[name] = int(tap_count.get(name, 0)) + 1 if recent else 1
				last_tap[name] = input_clock
				if name == "Dash" and tap_count[name] == 2:
					action(fighters[0], "BurstDash")
				else:
					action(fighters[0], "jump" if name == "Jump" else name)
			return

func handle_drag(id, pos):
	if editing and edit_target != "":
		var target = (pos + edit_offset).clamp(Vector2(62, 360), Vector2(1220, 660))
		if edit_target == "Joystick":
			joystick_center = target
		else:
			controls[edit_target] = target
	elif id == stick_id:
		stick = (pos - joystick_center) / 65.0
		stick = stick.limit_length(1.0)

func nearest_enemy(f, preferred = 0):
	if f != fighters[0]: return fighters[0]
	var best = {}
	var distance = INF
	for candidate in fighters.slice(1):
		if candidate.hp <= 0: continue
		if preferred != 0 and signf(candidate.x - f.x) != preferred: continue
		var gap = absf(candidate.x - f.x) + absf(candidate.y - f.y) * 0.35
		if gap < distance: best = candidate;distance = gap
	if best.is_empty() and preferred != 0: return nearest_enemy(f)
	return fighters[1] if best.is_empty() else best

func face_attack(f, dir):
	var rival = nearest_enemy(f, signf(dir.x) if absf(dir.x) > 0.35 and f == fighters[0] and not watch else 0)
	var facing = signf(rival.x - f.x)
	if absf(dir.x) > 0.35 and f == fighters[0] and not watch:
		facing = signf(dir.x)
	if facing != 0 and facing != f.face:
		f.face = facing
		f.pose_from = {}
		f.motion = {}
		f.last_tip = Vector2.ZERO
		f.visual_tip = Vector2.ZERO

func update_holds(dt):
	input_clock += dt
	for id in holds:
		var h = holds[id]
		h.time += dt
		if h.time >= HOLD_SECONDS and not h.fired:
			h.fired = true
			if h.name == "Punch": action(fighters[0], "Palm")
			elif h.name == "Kick": action(fighters[0], "SkyKick")
			elif h.name == "Sweep": action(fighters[0], "SweepKick")

func action(f, kind, buffered_direction = null):
	if not running or ko_time > 0 or f.special_stage >= 0 or f.hp <= 0:
		return
	if f.stun > 0:
		return
	if kind in ["Dash", "BurstDash"]:
		if (f.dash_cd <= 0 or (kind == "BurstDash" and f.dash_cd > 0.32)) and f.energy >= 10:
			var burst_dash = kind == "BurstDash"
			capture_transition(f, 0.06)
			var dir = f.face
			if f == fighters[0] and absf(input_vector().x) > 0.25:
				dir = signf(input_vector().x)
			f.dash_dir = dir
			f.dash = 0.3 if burst_dash else 0.18
			f.dash_cd = 0.85 if burst_dash else 0.65
			f.energy -= 8 if f.style == 3 else 10
			f.vx = dir * 670
			if f.y > 1:
				var aim = input_vector() if f == fighters[0] else Vector2(dir, 0)
				f.vy = - aim.y * 330 if absf(aim.y) > 0.3 else maxf(f.vy, 30)
				f.air_dash = true
			elif dir * f.face < 0:
				var aim = input_vector() if f == fighters[0] else Vector2.ZERO
				f.evade = "backflip" if aim.y < - 0.4 else ""
				f.evade_t = 0
				f.invulnerable = 0.16
				f.dash = 0.28
				if f.evade == "backflip":
					f.y = 1
					f.vy = 440
			f.dash_total = f.dash
			sound(200, 0.07)
		return
	if kind == "jump":
		if f.y > 1 and (f.x < LEFT_EDGE + 27 or f.x > RIGHT_EDGE - 27) and f.wall_cd <= 0:
			f.vx = 460 if f.x < LEFT_EDGE + 27 else -460
			f.vy = 440
			f.wall_cd = 0.55
			f.dash = 0.16
			f.dash_dir = signf(f.vx)
			burst(Vector2(f.x, FLOOR - f.y - 50), Color("#c3bdab"), 8)
			return
		if f.y < 1 and not f.guard:
			f.y = 1.0
			f.vy = 520.0 * (1.15 if f.style == 1 else 1.0)
			f.air_dash = false
			if f.x < LEFT_EDGE + 15 or f.x > RIGHT_EDGE - 15:
				f.vx = 430 if f.x < LEFT_EDGE + 15 else -430
				f.dash = 0.12
				f.dash_dir = signf(f.vx)
			sound(240, 0.06)
		return
	if kind in ["Special", "Super1", "Super2"]:
		var special_kind = 0 if kind == "Special" else 1 if kind == "Super1" else 2
		if f.attack >= 0 or f.cooldown > 0 or (special_kind == 0 and f.meter < 99.9) or (special_kind > 0 and not can_super(f, special_kind)):
			if f == fighters[0]:
				announce("Special charging" if special_kind == 0 else "Next super at " + str(next_milestone(f)) + " points")
			return
		face_attack(f, input_vector() if f == fighters[0] and not watch else Vector2.ZERO)
		if special_kind == 0: f.meter = 0
		else: f.milestone_used = floori(f.points / 600.0)
		f.special_kind = special_kind
		f.special_target = nearest_enemy(f, f.face).uid
		f.special_confirmed = false
		f.special_crossed = false
		f.cross_time = 0
		f.special_charge = 0.24 if special_kind == 1 else 0.12 if special_kind == 2 else 0.0
		f.focus = 5.0
		power_waves.append({"x": f.x, "life": 0.65, "color": f.color.lightened(0.55)})
		burst(Vector2(f.x, FLOOR - 70), f.color.lightened(0.65), 24)
		f.special_stage = 0
		f.guard = false
		f.queue = ""
		f.pending_actions.clear()
		f.attack_facing = f.face
		start_special_hit(f)
		sound(860, 0.35)
		return
	if f.guard and f == fighters[0]:
		f.guard = false
	if f.attack >= 0 or f.cooldown > 0:
		var aim = buffered_direction if buffered_direction != null else input_vector() if f == fighters[0] and not watch else Vector2.ZERO
		if f.queue == "":
			f.queue = kind
			f.queued_direction = aim
		elif f == fighters[0] and not watch and f.pending_actions.size() < 2:
			f.pending_actions.append({"kind": kind, "dir": aim})
		return
	var move_id = -1
	var direction = buffered_direction if buffered_direction != null else input_vector() if f == fighters[0] and not watch else Vector2.ZERO
	face_attack(f, direction)
	match kind:
		"Palm": move_id = 7
		"SkyKick": move_id = 13
		"SweepKick": move_id = 12
		"Punch":
			if direction.y < - 0.45:
				move_id = 6
			elif direction.y > 0.45:
				move_id = 10
			else:
				move_id = f.indices[0] %3
				f.indices[0] += 1
		"Kick":
			if f.y > 15:
				move_id = 13 if absf(direction.x) > 0.4 else 9
			elif direction.y < - 0.45:
				move_id = 12
			elif direction.x * f.face > 0.45:
				move_id = 5
			else:
				move_id = 3 + f.indices[1] %3
				f.indices[1] += 1
		"Sweep": move_id = 9 if f.y > 15 else 8
	if move_id < 0:
		return
	if f.energy < MOVES[move_id].cost:
		if f == fighters[0]:
			announce("Recover stamina before a heavy attack")
		return
	f.energy -= MOVES[move_id].cost
	begin_attack(f, move_id)
	if move_id == 13:
		f.y = maxf(1, f.y)
		f.vy = 430
		f.aerial_drive = 0.66
		f.vx = f.face * 590
		announce("Wuxia • Sky-rider kick", 1.5)

func input_vector():
	var result = stick
	if Input.is_physical_key_pressed(KEY_A):
		result.x = -1
	if Input.is_physical_key_pressed(KEY_D):
		result.x = 1
	if Input.is_physical_key_pressed(KEY_W):
		result.y = -1
	if Input.is_physical_key_pressed(KEY_S):
		result.y = 1
	if Input.get_connected_joypads().size() > 0:
		var axis = Vector2(Input.get_joy_axis(0, JOY_AXIS_LEFT_X), Input.get_joy_axis(0, JOY_AXIS_LEFT_Y))
		if axis.length() > 0.18:
			result = axis
	return result

func begin_attack(f, id):
	capture_transition(f, 0.095 if f.special_stage >= 0 or f.hit else 0.075)
	f.attack = id
	f.attack_t = 0
	f.hit = false
	f.last_tip = Vector2.ZERO
	f.visual_tip = Vector2.ZERO
	f.attack_facing = f.face
	if f == fighters[0]:
		attack_history.append(id)
		if attack_history.size() > 128: attack_history.pop_front()
		announce(MOVES[id].name)
	sound(280, 0.035)

func next_milestone(f):
	return (f.milestone_used + 1) * 600
func can_super(f, kind):
	return f.points >= kind * 600 and floori(f.points / 600.0) > f.milestone_used
func special_sequence(f):
	return [SPECIAL_SEQUENCE, THUNDER_SEQUENCE, HEAVEN_SEQUENCE][f.special_kind]
func special_final(f):
	return f.special_stage >= 0 and f.special_stage == special_sequence(f).size() - 1
func combo_target(f):
	for e in fighters:
		if e.uid == f.special_target and e.hp > 0: return e
	return {}
func cancel_special(f):
	var target = combo_target(f)
	if not target.is_empty() and f.special_kind == 2 and target.juggle > 0:
		target.juggle = 0
		target.knockdown = true
	f.special_stage = -1
	f.special_charge = 0
	f.special_confirmed = false
	f.attack = -1
	f.queue = ""
	f.pending_actions.clear()
	f.cooldown = 0.35
	f.focus = 0
func start_special_hit(f):
	var seq = special_sequence(f)
	begin_attack(f, seq[f.special_stage])
	if f == fighters[0]: special_events.append(seq[f.special_stage])
	if f.special_kind == 2 and f.special_stage > 0:
		f.y = maxf(f.y, 1)
		f.vy = 365 if f.special_stage == 1 else 145
	if special_final(f) and f.special_kind == 0:
		f.y = maxf(f.y, 1)
		f.vy = 320
	if f.special_kind == 2 and special_final(f):
		f.vy = -380
	if f.special_stage == 0: announce(SPECIAL_NAMES[f.special_kind], 2)
	if special_final(f):
		var hue = [Color("#eed18d"), Color("#71cfff"), Color("#ef927c")][f.special_kind]
		power_waves.append({"x": f.x, "life": 0.65, "color": hue})


func label_for_settings(text):
	var node = label(text, Vector2.ZERO, 16)
	node.add_theme_color_override("font_color", Color("#ead6a5"))
	return node

func set_guard(f, on):
	var next = on and f.attack < 0 and f.y < 1 and f.stun <= 0 and f.energy > 3
	if next and not f.guard and f.guard_cd <= 0:
		f.parry = 0.13
		f.guard_cd = 0.45
	f.guard = next

func ai_move(f, other, dt):
	if practice and f == fighters[1]:
		if partner == "Stationary":
			set_guard(f, false)
			return 0.0
		if partner == "Defending":
			set_guard(f, other.attack >= 0)
			return 0.0
	if ko_time > 0 or f.hp <= 0:
		return 0.0
	var gap = absf(other.x - f.x)
	var effective_difficulty = clampi(difficulty + (stage - 1 if campaign_active and f != fighters[0] else 0), 0, 4)
	var preferred_gap = 105 if f.style == 0 else 123 if f.style == 1 else 88 if f.style == 2 else 115

	if f.retreat > 0:
		set_guard(f, other.attack >= 0 and gap < 165)
		if gap > RETREAT_MIN_GAP:
			return 0.0
		return - f.face if f.stun <= 0 else 0.0
	if f.rest > 0:
		set_guard(f, other.attack >= 0 and gap < 150)
		return 0.0
	f.think -= dt
	if f.think <= 0:
		f.think = randf_range(0.22, 0.52) / (0.7 + aggression + effective_difficulty * 0.21)
		f.plan = "approach"
		if other.attack >= 0 and gap < 155 and randf() < 0.12 + effective_difficulty * 0.12:
			f.plan = "guard"
		elif gap < 65 and randf() < 0.18:
			f.plan = "retreat"
		if gap < 150 and f.plan != "guard" and randf() < aggression + 0.15:
			set_guard(f, false)
			if can_super(f, 2) and randf() < 0.14:
				action(f, "Super2")
			elif can_super(f, 1) and randf() < 0.12:
				action(f, "Super1")
			elif f.meter >= 100 and f.hp < MAX_HP * 0.65 and randf() < 0.12:
				action(f, "Special")
			else:
				var choices = ["Punch", "Punch", "Kick", "Sweep"]
				if other.guard: choices = ["Sweep", "Kick", "Sweep"] if effective_difficulty >= 1 else choices
				elif f.style == 1 or gap > 115: choices = ["Kick", "Kick", "Punch"]
				elif f.style == 2: choices = ["Punch", "Punch", "Punch", "Kick"]
				elif f.style == 3: choices = ["Punch", "Sweep", "Kick"]
				if other.y > 30 and gap < 140: choices = ["Kick", "Punch"]
				action(f, choices.pick_random())
		if gap > 220 and gap < 440 and f.charge_cd <= 0 and randf() < 0.28:
			action(f, "Dash")
			f.charge_cd = 4
		if gap > 130 and gap < 220 and randf() < 0.06:
			action(f, "jump")
	set_guard(f, f.plan == "guard")
	if f.plan == "guard":
		return 0.0
	if f.plan == "retreat":
		return - f.face
	return f.face if gap > preferred_gap else 0.0

func _physics_process(dt):
	if headless_test:
		return
	if running:
		update_game(dt)
	update_labels()

func update_game(dt):
	if running:
		if not watch: update_holds(dt)
		for f in fighters:
			f.meter = minf(100.0, f.meter + 100.0 * dt / special_refill_seconds)
		var elapsed = dt
		var active = fighters.filter( func(f): return f.special_stage >= 0)
		if ko_time > 0: elapsed *= 0.24
		elif not active.is_empty():
			var final = active.filter( func(f): return special_final(f))
			if not final.is_empty():
				elapsed *= [0.34, 0.64, 0.26][final[0].special_kind]
			else: elapsed *= 1.52 if active[0].special_kind == 1 else 1.3

		if freeze > 0:
			freeze -= dt
			elapsed *= 0.2
		var remaining = elapsed
		while remaining > 0 and running:
			var step = minf(remaining, 1.0 / 60)
			tick(step)
			remaining -= step
		if running and not practice and ko_time <= 0:
			round_remaining = maxf(0, round_remaining - dt)
			if round_remaining <= 0:
				finish_round("timeout")
		if ko_time > 0:
			ko_time -= dt
			if ko_time <= 0:
				finish_round()
	update_labels()

func tick(dt):
	clock += dt
	phase += dt
	shake = maxf(0, shake - dt * 40)
	status_time = maxf(0, status_time - dt)
	combo_timer = maxf(0, combo_timer - dt)
	if combo_timer == 0:
		combo = 0
	var player = fighters[0]
	var enemy = nearest_enemy(player)
	var direction = input_vector().x
	var threat = false
	for f in fighters:
		if f.hp > 0 and f.attack < 0 and f.stun <= 0 and f.special_stage < 0:
			var rival = nearest_enemy(f)
			if f == player and absf(direction) > 0.35 and fighters.size() > 2:
				rival = nearest_enemy(f, signf(direction))
			var next_face = signf(rival.x - f.x)
			if next_face != 0 and next_face != f.face:
				f.face = next_face
				f.motion = {}
				f.pose_from = {}
	threat = fighters.slice(1).any( func(e): return e.hp > 0 and e.attack >= 0 and absf(player.x - e.x) < 175 and signf(e.x - player.x) == player.face)
	var block = guard_held or Input.is_physical_key_pressed(KEY_L) or (direction * player.face < - 0.25 and threat)
	if Input.get_connected_joypads().size() > 0:
		block = block or Input.is_joy_button_pressed(0, JOY_BUTTON_RIGHT_SHOULDER)
	set_guard(player, block)
	if watch: direction = ai_move(player, enemy, dt)
	advance(player, direction, dt)
	for rival in fighters.slice(1):
		advance(rival, ai_move(rival, player, dt), dt)
	for i in range(fighters.size()):
		for j in range(i + 1, fighters.size()):
			var a = fighters[i]
			var b = fighters[j]
			if a.hp <= 0 or b.hp <= 0: continue
			if (a.special_stage == 3 and a.special_kind == 2 and not a.special_crossed and a.special_target == b.uid) or (b.special_stage == 3 and b.special_kind == 2 and not b.special_crossed and b.special_target == a.uid): continue
			if absf(a.y - b.y) < 65 and absf(a.x - b.x) < 42:
				var mid = (a.x + b.x) / 2
				var sign_dir = 1 if a.x < b.x else -1
				a.x = clampf(mid - sign_dir * 21, LEFT_EDGE, RIGHT_EDGE)
				b.x = clampf(mid + sign_dir * 21, LEFT_EDGE, RIGHT_EDGE)
				a.motion = {}
				b.motion = {}
	var contacts = []

	if ko_time <= 0:
		var ordered = fighters.slice(1)
		ordered.sort_custom( func(a, b): return absf(a.x - player.x) < absf(b.x - player.x))
		var previous_tip = player.last_tip
		for rival in ordered:
			if rival.hp <= 0: continue
			player.last_tip = previous_tip
			var contact = find_contact(player, rival)
			if not contact.is_empty(): contacts.append(contact)
			contact = find_contact(rival, player)
			if not contact.is_empty(): contacts.append(contact)
	if contacts.size() > 1: trades += 1
	for contact in contacts:
		if contact.a.hp > 0 and (contact.a.attack >= 0 or contact.a.special_kind == 0): apply_contact(contact)
	camera_x = lerpf(camera_x, clampf(player.x - 640, -400, RIGHT_EDGE - 640 + 200), 1 - exp( - dt * 7.5))
	for effect in effects:
		effect.life -= dt
		effect.p += effect.v * dt
		effect.v.y += 130 * dt
	effects = effects.filter( func(e): return e.life > 0)
	advance_blood(dt)
	for ring in impact_rings: ring.life -= dt
	impact_rings = impact_rings.filter( func(r): return r.life > 0)
	for wave in power_waves: wave.life -= dt
	power_waves = power_waves.filter( func(w): return w.life > 0)
	for trail in trails:
		trail.life -= dt
	trails = trails.filter( func(t): return t.life > 0)
	for path in motion_paths:
		path.life -= dt
	motion_paths = motion_paths.filter( func(t): return t.life > 0)
	if motion_paths.size() > 60:
		motion_paths = motion_paths.slice(motion_paths.size() - 60)
	if practice:
		for f in fighters:
			f.hp = MAX_HP
	else:
		for rival in fighters.slice(1):
			if rival.hp <= 0 and rival.reaction != "ko":
				enemies_defeated += 1
				rival.reaction = "ko"
				rival.reaction_t = 0
				rival.stun = 5
				rival.attack = -1
				rival.special_stage = -1
				rival.queue = ""
				rival.pending_actions.clear()
				rival.vy = 130
				rival.y = maxf(rival.y, 1)
	if not practice and (player.hp <= 0 or fighters.slice(1).all( func(e): return e.hp <= 0)) and ko_time <= 0:
		ko_time = 3.0
		sound(45, 0.4)
		announce("KNOCKOUT • Slow motion", 4)

		for f in fighters:
			if f.hp <= 0:
				f.reaction = "ko"
				f.reaction_t = 0
				f.stun = 5
				f.vy = 160
				f.y = maxf(f.y, 1)

func advance(f, dir, dt):
	var was_stunned = f.stun > 0
	var was_landing = f.land > 0
	var landing_pose = pose(f) if was_landing else {}
	f.transition_elapsed += dt
	for key in ["juggle", "focus", "stun", "cooldown", "parry", "guard_cd", "dash_cd", "land", "wall_cd", "flash", "charge_cd", "invulnerable"]:
		f[key] = maxf(0, f[key] - dt)
	if was_landing and f.land <= 0:
		if f.reaction == "landing": f.reaction = ""
		transition_from(f, landing_pose, 0.12)
	f.energy = minf(100, f.energy + dt * (12 if f.attack < 0 else 3))
	if f.evade != "":
		f.evade_t += dt
		if f.evade_t > 0.65:
			f.evade = ""
	f.hurt_load = maxf(0, f.hurt_load - dt * 6)
	if f.retreat > 0:
		f.retreat = maxf(0, f.retreat - dt)
		if f.retreat == 0:
			f.rest = RETREAT_REENGAGE_DELAY
	elif f.rest > 0:
		f.rest = maxf(0, f.rest - dt)
	if f.reaction != "":
		f.reaction_t += dt
		if f.reaction_t > (1.58 if f.reaction == "fall" else 1.25) and f.reaction != "ko":
			f.reaction = ""
	if was_stunned and f.stun <= 0 and f.special_stage >= 0:
		f.stun = 1e-05
		capture_transition(f, 0.11)
		f.stun = 0.0
		f.last_tip = Vector2.ZERO
		f.visual_tip = Vector2.ZERO
	if f.stun > 0:
		f.vx *= exp( - dt * 3.8)
	elif f.special_stage >= 0:
		var other = combo_target(f)
		if other.is_empty():
			cancel_special(f)
		else:
			if f.special_charge > 0:
				f.special_charge = maxf(0, f.special_charge - dt)
				f.vx = 0
			else:
				if f.special_kind == 2 and f.special_stage == 3 and not f.special_crossed:
					f.cross_time += dt

					f.vx = f.face * 490
					if (other.x - f.x) * f.face < -86 or f.cross_time > 0.68:
						f.special_crossed = true
						f.face = 1 if other.x > f.x else -1
						f.pose_from = {}
						f.last_tip = Vector2.ZERO
				else:
					if f.attack_t < 0.08: f.face = 1 if other.x > f.x else -1
					var distance = absf(other.x - f.x)
					var desired = 92 if f.attack == 17 else 48 if f.attack in [6, 14, 15] else 65 if f.attack == 10 else 80 if f.special_kind == 2 else 83
					f.vx = f.face * clampf((distance - desired) * 12, -160 if f.attack == 17 else 0, 550 if f.special_kind > 0 else 400)
				if f.special_kind == 1 and f.special_charge <= 0 and absf(f.vx) > 180 and Engine.get_physics_frames() % 3 == 0:
					trails.append({"pose": pose(f), "color": Color("#70d5ff"), "face": f.face, "life": 0.16})
				if f.special_kind == 2 and f.special_stage > 0:
					var target_y = maxf(28, other.y + (117 if f.attack == 17 else 46))
					f.vy = clampf((target_y - f.y) * 18, -420, 550)

	elif f.aerial_drive > 0 and f.attack == 13:
		f.aerial_drive = maxf(0, f.aerial_drive - dt)
		f.vx = f.face * lerpf(260, 640, clampf(f.aerial_drive / 0.66, 0, 1)) * f.stats.speed

		if f.attack_t < 0.4: f.vy = maxf(f.vy, -22)
	elif f.dash > 0:
		f.dash -= dt
		f.vx = f.dash_dir * 640 * f.stats.speed
		if Engine.get_physics_frames() % 3 == 0:
			trails.append({"pose": pose(f), "color": f.color, "face": f.face, "life": 0.16})
	else:
		var speed = 110 if f.retreat > 0 or f.guard else (90 if f.attack >= 0 else 145 if dir * f.face < 0 else 190)
		f.vx = lerpf(f.vx, dir * speed * f.stats.speed + (f.face * 45 if f.attack >= 0 else 0), 1 - exp( - dt * 16))
	var old_x = f.x
	f.x = clampf(f.x + f.vx * dt, LEFT_EDGE, RIGHT_EDGE)
	f.gait += absf(f.x - old_x) / 132.0
	f.walk = lerpf(f.walk, clampf(absf(f.vx) / 175.0, 0, 1), 1 - exp( - dt * 10))
	var other = nearest_enemy(f)
	var previous_state = f.motion.get("state", "")
	var previous_pose = pose(f)
	Motion.advance(f, other, f.x - old_x, dt, running)
	if f.motion.state != previous_state and Motion.locomotion(f):
		transition_from(f, previous_pose, 0.16)
	if (f.x <= LEFT_EDGE or f.x >= RIGHT_EDGE) and f.stun > 0 and f.wall_cd <= 0:
		f.wall_cd = 0.8
		f.vx = - f.vx * 0.35
		if f.reaction != "ko":
			f.reaction = "stagger"
			f.reaction_t = 0
		burst(Vector2(f.x, FLOOR - 80), Color("#becbc1"), 10)
	if f.y > 0 or f.vy != 0:
		var landing_speed = f.vy
		f.y += f.vy * dt
		f.vy -= 1330 * dt
		if f.juggle > 0: f.vy = clampf((90 - f.y) * 9, -160, 280)
		if f.reaction == "ko": f.vx *= exp( - dt * 0.8)
		if f.y <= 0:
			capture_transition(f, 0.1)
			f.y = 0.0
			f.vy = 0.0
			f.land = 0.2
			f.air_dash = false
			if f.knockdown and f.reaction != "ko":
				f.reaction = "fall"
				f.reaction_t = 0
				f.stun = 1.58
				f.knockdown = false
			impact_rings.append({"p": Vector2(f.x, FLOOR - 3), "life": 0.2, "heavy": true, "color": Color("#e9b080")})
			burst(Vector2(f.x, FLOOR), Color("#c5c3b4"), 10)
			sound(75, 0.1)
			if landing_speed < -440 and f.reaction not in ["ko", "fall"]:
				impact_rings.append({"p": Vector2(f.x, FLOOR - 3), "life": 0.2, "heavy": true, "color": Color("#d6cbb1")})
				f.reaction = "landing"
				f.reaction_t = 0

	if f.attack >= 0 and f.stun <= 0 and ko_time <= 0 and f.special_charge <= 0 and not (f.special_kind == 2 and f.special_stage == 3 and not f.special_crossed):
		var visual = pose(f)
		var spec = MOVES[f.attack]
		var tip = visual.ka if f.attack == 11 else visual.ea if f.attack == 14 else visual[spec.limb + ("B" if spec.get("rear", false) else "A")]
		if visual.extension > 0.2 and f.visual_tip != Vector2.ZERO and tip.distance_to(f.visual_tip) > 1.5:
			motion_paths.append({"a": f.visual_tip, "b": tip, "life": 0.13, "wide": spec.limb == "foot"})
		f.visual_tip = tip
		f.attack_t += dt
		var duration = MOVES[f.attack].duration
		if f.attack_t >= duration or (f.special_stage < 0 and f.hit and f.queue != "" and f.attack_t > duration * 0.8):
			capture_transition(f, 0.12)
			f.attack = -1
			f.cooldown = 0.05
			if f.special_stage >= 0:
				if f.special_kind > 0 and not f.special_confirmed:
					cancel_special(f)
				else:
					f.special_stage += 1
					if f.special_stage < special_sequence(f).size():
						start_special_hit(f)
					else:
						f.special_stage = -1
						f.cooldown = 0.25
	if ko_time <= 0 and f.attack < 0 and f.queue != "" and f.cooldown <= 0 and f.stun <= 0 and f.special_stage < 0:
		var queued = f.queue
		var aim = f.queued_direction
		f.queue = ""
		if not f.pending_actions.is_empty():
			var next = f.pending_actions.pop_front()
			f.queue = next.kind
			f.queued_direction = next.dir
		action(f, queued, aim)

func ik(origin, target, length, side):
	var offset = target - origin
	var distance = clampf(offset.length(), 0.01, length * 2 - 0.001)
	var direction = offset.normalized()
	var height = sqrt(maxf(0, length * length - distance * distance / 4))
	return [origin + direction * distance / 2 + Vector2( - direction.y, direction.x) * height * side, origin + direction * distance]

func capture_transition(f, duration):
	var g = pose(f)
	transition_from(f, g, duration)

func transition_from(f, g, duration):
	var origin = Vector2(f.x, FLOOR - f.y)
	f.pose_from = {}
	for key in g:
		f.pose_from[key] = g[key] - origin if g[key] is Vector2 else g[key]
	f.transition_elapsed = 0.0
	f.transition_duration = duration

func pose(f):
	var g = target_pose(f)
	if f.pose_from.is_empty() or f.transition_elapsed >= f.transition_duration:
		return g
	var weight = smoothstep(0.0, f.transition_duration, f.transition_elapsed)
	var origin = Vector2(f.x, FLOOR - f.y)
	for key in g:
		if not f.pose_from.has(key):
			continue
		if g[key] is Vector2:
			g[key] = (f.pose_from[key] + origin).lerp(g[key], weight)
		elif key == "toeA" or key == "toeB":
			g[key] = lerp_angle(f.pose_from[key], g[key], weight)
	for pair in [["footA", g.toeA], ["footB", g.toeB]]:
		g[pair[0]].y = minf(g[pair[0]].y, FLOOR - Foot.drop(pair[1]))
	return g

func target_pose(f):
	if f.y <= 0 and (f.attack < 0 or f.stun > 0) and f.reaction in ["head", "body", "twist", "stagger"]:
		return Motion.recoil_pose(f, phase)
	if f.attack >= 0 and f.stun <= 0:
		return CombatPoses.attack(f, MOVES[f.attack].duration)
	if f.reaction in ["fall", "ko"] and f.y <= 0:
		return Motion.ground_pose(f, CombatPoses.solve(f, CombatPoses.frame(), 0))
	if f.y > 0:
		return CombatPoses.airborne(f)
	if f.land > 0:
		return CombatPoses.landing(f)
	if f.dash > 0:
		return CombatPoses.dash(f)
	return Motion.pose(f, phase)

func segment_distance(p, a, b):
	var delta = b - a
	var t = clampf((p - a).dot(delta) / maxf(0.01, delta.length_squared()), 0, 1)
	return p.distance_to(a + delta * t)

func find_contact(attacker, defender):
	if (attacker.special_kind == 2 and attacker.special_stage == 3 and not attacker.special_crossed) or attacker.special_charge > 0 or (attacker.special_stage >= 0 and attacker.special_target != defender.uid): return {}
	if attacker.hp <= 0 or defender.hp <= 0 or attacker.attack < 0 or attacker.stun > 0 or defender.invulnerable > 0:
		return {}
	if (defender.x - attacker.x) * attacker.face < -18: return {}
	var move = MOVES[attacker.attack]
	var geometry = pose(attacker)
	var suffix = "B" if move.get("rear", false) else "A"
	var tip = geometry.ka if attacker.attack == 11 else geometry.ea if attacker.attack == 14 else geometry[move.limb + suffix]
	var old = attacker.last_tip if attacker.last_tip != Vector2.ZERO else tip
	attacker.last_tip = tip
	var progress = attacker.attack_t / move.duration
	if attacker.hit or progress < 0.32 or progress > 0.8:
		return {}
	var receiver = pose(defender)
	var targets = [[receiver.head, receiver.head, 18.0], [receiver.chest, receiver.hip, 12.0]]
	if attacker.attack == 8:
		targets = [[receiver.hip, receiver.ka, 10.0], [receiver.ka, receiver.footA, 10.0], [receiver.hip, receiver.kb, 10.0], [receiver.kb, receiver.footB, 10.0]]
	for target in targets:
		var closest = Geometry2D.get_closest_points_between_segments(old, tip, target[0], target[1])
		if closest[0].distance_to(closest[1]) < target[2] + (9 if move.limb == "foot" else 8):
			attacker.hit = true
			return {"a": attacker, "b": defender, "move": move, "point": closest[0], "id": attacker.attack}
	return {}

func cancel_dash_on_contact(f):
	f.dash = 0.0
	f.aerial_drive = 0.0
	f.evade = ""
	f.invulnerable = 0.0

func apply_contact(contact):
	var a = contact.a
	var b = contact.b
	var move = contact.move
	var frontal = signf(a.x - b.x) == b.face
	var block = b.guard and frontal and contact.id != 8
	if block and b.parry > 0:
		capture_transition(a, 0.055)
		cancel_dash_on_contact(a)
		a.stun = 0.3
		if a.special_stage >= 0 and a.special_kind > 0: cancel_special(a)
		if a.special_stage < 0:
			a.attack = -1
			a.queue = ""
			a.pending_actions.clear()
		a.reaction = "stagger"
		a.reaction_t = 0
		a.vx = - a.face * 180
		b.parry = 0
		parries += 1
		b.points += 50
		burst(contact.point, Color("#6d9d8d"), 14)
		sound(680, 0.1)
		announce("Parry • counter opening")
		return
	capture_transition(b, 0.045)
	cancel_dash_on_contact(b)
	var damage = move.power * a.stats.power * b.stats.defense * (0.18 if block else 1.0)
	if a.special_stage >= 0:
		damage = SPECIAL_DAMAGE[a.special_kind][a.special_stage] * (0.18 if block else 1.0)
		if not block: a.special_confirmed = true
	elif a.focus > 0: damage *= 1.08
	if a.style == 2 and a.indices[0] %3 == 0 and contact.id == 2: damage *= 1.12
	impact_rings.append({"p": contact.point, "life": 0.2, "heavy": move.power >= 13, "color": Color("#b4d4c7") if block else Color("#f6d29c")})
	b.hp = maxf(0, b.hp - damage)
	if block: b.points += 10
	else:
		b.points += 5
		if a.special_stage < 0:
			a.points += 45 if contact.id in [9, 13] else 35 if contact.id == 8 else 30 if move.limb == "foot" else 15 if move.power < 10 else 25
		if b.hp <= 0: a.points += 100
	if block and a.special_stage >= 0 and a.special_kind > 0 and a.special_stage == 0:
		cancel_special(a)
	if b.special_stage >= 0 and b.special_kind > 0:
		cancel_special(b)
	b.energy = maxf(0, b.energy - (7 if block else 0))
	if b.special_stage < 0:
		b.attack = -1
		b.queue = ""
		b.pending_actions.clear()
	b.stun = 0.075 if block else (1.58 if move.reaction == "fall" else 0.18)
	if b.special_stage >= 0:
		b.stun = maxf(b.stun, 0.28 if move.power < 13 else 0.4)
	b.reaction = "stagger" if block else move.reaction
	b.reaction_t = 0.0
	b.vx = a.face * move.push * (0.22 if block else 1)
	if a.special_stage >= 0 and not special_final(a) and not block:
		if a.special_kind != 2 or a.special_stage > 0:
			b.reaction = "head" if a.special_stage % 2 == 1 else "body"
		b.vx = a.face * 35
		b.stun = maxf(b.stun, 1.15 if a.special_kind == 2 else 0.7)
		b.guard = false
		b.retreat = 0
		b.rest = 0
		if a.special_kind == 2:
			b.juggle = 1.4
			b.y = maxf(1, b.y)
			b.vy = maxf(b.vy, 120)
			b.knockdown = false
	if not block:
		spawn_blood(contact.point, a.face, move.power)
		b.hurt_load += damage
		if (a.special_stage < 0 or special_final(a)) and b.hurt_load >= 24 and b.retreat <= 0 and b.rest <= 0 and b.special_stage < 0:
			b.retreat = randf_range(1.4, 2.0)
			b.hurt_load = 0
			retreat_events += 1
	b.flash = 0.065
	if not block and move.reaction == "launch" and (a.special_stage < 0 or special_final(a) or (a.special_kind == 2 and a.special_stage == 0)):
		b.knockdown = true
		b.y = maxf(1, b.y)
		b.vy = 420 if contact.id in [11, 13, 15, 16] or a.special_kind == 2 else 310
	if not block and a.special_stage >= 0 and a.special_kind == 2 and contact.id == 17:
		b.juggle = 0
		b.vy = -520
		b.knockdown = true
		b.y = maxf(1, b.y)
		impact_rings.append({"p": Vector2(b.x, FLOOR - 3), "life": 0.2, "heavy": true, "color": Color("#ef927c")})
	if not block and a == fighters[0]:
		combo = combo + 1 if combo_timer > 0 else 1
		combo_timer = 1.2
		best_combo = maxi(best_combo, combo)
		if a.special_stage < 0:
			if combo == 3: a.points += 40
			if combo == 5: a.points += 75
	hits += 1
	freeze = 0.025 if move.power < 13 else 0.045
	shake = 3 if move.power < 13 else 6
	burst(contact.point, Color("#bc965a") if not block else Color("#88a595"), 12)
	sound(150 if block else (100 if move.limb == "hand" else 65), 0.09)
	if vibration_enabled and a == fighters[0]:
		Input.vibrate_handheld(22)
	announce(("Opponent • " if a != fighters[0] else "") + move.name + (" blocked" if block else " landed"))
	if practice and a == fighters[0] and combo >= challenge_goal and not block:
		announce(str(challenge_goal) + " hit challenge cleared!", 2)
		challenge_goal += 2
		challenge_cleared += 1

func burst(position, color, count):
	for i in range(count):
		var direction = Vector2.from_angle(randf() * TAU)
		effects.append({"p": position, "v": direction * randf_range(35, 180), "life": randf_range(0.18, 0.36), "color": color})
	if effects.size() > 100:
		effects = effects.slice(effects.size() - 100)

func spawn_blood(point, direction, power):

	for i in range(5 if power >= 15 else 3):
		blood_particles.append({"p": point, "v": Vector2(direction * randf_range(35, 95), randf_range(-70, 8)), "life": randf_range(0.16, 0.28), "radius": randf_range(1.2, 2.1)})
	if blood_particles.size() > 40:
		blood_particles = blood_particles.slice(blood_particles.size() - 40)

func advance_blood(dt):
	for p in blood_particles:
		p.life -= dt
		p.p += p.v * dt
		p.v.y += 260 * dt
	blood_particles = blood_particles.filter( func(p): return p.life > 0 and p.p.y < FLOOR)

func countdown_text():
	if practice:
		return "∞"
	var seconds = ceili(maxf(0, round_remaining))
	return str(floori(seconds / 60.0)) + ":" + str(seconds % 60).pad_zeros(2)

func finish_round(reason = "ko"):
	running = false
	over = true
	clear_inputs()
	var enemy_hp = 0.0
	for e in fighters.slice(1): enemy_hp += e.hp
	if selected_mode == 4 and campaign_active:
		round_result = "Victory" if enemy_hp <= 0 and fighters[0].hp > 0 else "Opponent wins"
	else:
		var draw = is_equal_approx(fighters[0].hp, enemy_hp)
		round_result = "Draw" if draw else "Victory" if fighters[0].hp > enemy_hp else "Opponent wins"
	if not headless_test and not watch and not practice and round_result == "Victory":
		wins += 1
		xp += 30 + (10 if campaign_active else 0)
		if selected_mode == 4: best_survival = maxi(best_survival, stage)
		if campaign_active and (selected_mode == 4 or stage < 3):
			campaign_next = true
			survival_hp = fighters[0].hp
			carried_points = fighters[0].points
			carried_milestone = fighters[0].milestone_used
	save_settings()
	refresh_selection()
	overlay_title.text = ("Time up • " if reason == "timeout" else "") + round_result
	if campaign_next:
		start_button.text = "Next opponent • " + str(stage + 1)
	elif campaign_active and selected_mode == 3 and stage == 3 and round_result == "Victory":
		overlay_title.text = "Tournament champion"
		start_button.text = "New tournament"
	else:
		start_button.text = "Fight again"
	for menu in [menu_mode, style_menu, opponent_menu, arena_menu]: menu.disabled = campaign_next
	menu_partner.disabled = campaign_next or menu_mode.selected != 1
	overlay.show()
	announce(("Time up • " if reason == "timeout" else "Round complete • ") + round_result, 60)

func update_labels():
	if is_instance_valid(points_label) and fighters.size() > 0:
		var p = fighters[0]
		points_label.text = "◆ " + str(p.points)
		super_label.text = "⚡" if can_super(p, 1) else "◆ " + str(next_milestone(p))
	if timer_label:
		timer_label.text = countdown_text()
		timer_label.add_theme_color_override("font_color", Color("#f2a18a") if not practice and round_remaining <= 10 else Color("#e7e9dc"))
	for i in range(2):
		if health_labels.size() > i:
			health_labels[i].text = Styles.stats(fighters[i].style).name + "  " + str(ceili(fighters[i].hp)) + " / 350"
			if i == 1 and fighters.size() > 2:
				health_labels[i].text = "RIVALS  •  " + str(fighters.slice(1).filter( func(e): return e.hp > 0).size()) + " ACTIVE"
	var mode_status = ""
	if selected_mode == 4 and campaign_active:
		mode_status = "WAVE " + str(stage) + " • " + str(fighters.slice(1).filter( func(e): return e.hp > 0).size()) + " RIVALS LEFT"
	elif campaign_active: mode_status = "STAGE " + str(stage) + " • " + mode_names[selected_mode]
	elif practice: mode_status = "PRACTICE • " + str(challenge_goal) + " HIT CHALLENGE"
	challenge.text = mode_status + ("    COMBO " + str(combo) + " • BEST " + str(best_combo) if combo > 1 else "")
	if editing:
		pause_button.text = "✓"
		pause_button.icon = null
	elif status_time <= 0:
		status_label.text = combo_help

func rounded_line(a, b, width, color):
	draw_line(a, b, color, width, true)
	draw_circle(a, width * 0.5, color)
	draw_circle(b, width * 0.5, color)

func draw_fighter(g, color, direction, alpha = 1.0):
	var back = color.darkened(0.16)
	if alpha > 0.9:
		var rim = color.lightened(0.23)
		for segment in [["hip", "kb", 14], ["kb", "footB", 11], ["sb", "eb", 12], ["eb", "handB", 10], ["hip", "chest", 23], ["chest", "head", 13], ["hip", "ka", 15], ["ka", "footA", 12], ["sa", "ea", 13], ["ea", "handA", 11]]:
			rounded_line(g[segment[0]], g[segment[1]], segment[2] + 1.5, rim)
		draw_circle(g.head, 19, rim)
	color.a = alpha
	back.a = alpha
	rounded_line(g.hip, g.kb, 14, back)
	rounded_line(g.kb, g.footB, 11, back)
	draw_foot(g.footB, g.toeB, direction, back)
	rounded_line(g.sb, g.eb, 12, back)
	rounded_line(g.eb, g.handB, 10, back)
	draw_circle(g.handB, 6, back)
	rounded_line(g.hip, g.chest, 23, color)
	rounded_line(g.chest, g.head, 13, color)
	rounded_line(g.hip, g.ka, 15, color)
	rounded_line(g.ka, g.footA, 12, color)
	draw_foot(g.footA, g.toeA, direction, color)
	rounded_line(g.sa, g.ea, 13, color)
	rounded_line(g.ea, g.handA, 11, color)
	draw_circle(g.head, 18, color)
	draw_circle(g.handA, 7, color)
	if alpha > 0.9:
		var eye = g.head + Vector2(direction * 7, -1)
		var points = PackedVector2Array([eye + Vector2( - direction * 4, -5), eye + Vector2(direction * 7, 3), eye + Vector2(direction * 1, 5), eye + Vector2( - direction * 3, 2)])
		draw_colored_polygon(points, Color("#fff8eb"))


func draw_contact_shadow(f, g):
	if soft_shadow == null: return
	var a: Vector2 = g.footA
	var b: Vector2 = g.footB
	var left = minf(a.x, b.x)
	var right = maxf(a.x, b.x)
	var altitude = maxf(0.0, f.y)
	var width = maxf(66.0, right - left + 46.0) + altitude * 0.12
	var center = (left + right) * 0.5 + 8.0
	var opacity = clampf(1.0 - altitude / 260.0, 0.19, 1.0)
	draw_texture_rect(soft_shadow, Rect2(center - width * 0.5, FLOOR - 8, width, 30 + altitude * 0.04), false, Color(0.22, 0.2, 0.17, 0.43 * opacity))
	for foot in [a, b]:
		var contact = clampf(1.0 - (FLOOR - foot.y) / 28.0, 0.0, 1.0)
		if contact > 0.01:
			draw_texture_rect(soft_shadow, Rect2(foot.x - 19, FLOOR - 8, 38, 17), false, Color(0.18, 0.16, 0.13, 0.43 * contact))

func _draw():
	for y in range(0, 110, 4):
		draw_rect(Rect2(0, y, 1280, 4), Color(0.06, 0.04, 0.02, 0.44 * (1 - float(y) / 110)))
	draw_leaves()
	var offset = Vector2( - camera_x, 0)
	if shake_enabled and running: offset += Vector2(sin(phase * 173) * shake, cos(phase * 137) * shake * 0.4)
	draw_set_transform(offset)
	for path in motion_paths:
		var ink = Color("#e0d5b6")
		ink.a = path.life / 0.13 * 0.45
		draw_line(path.a, path.b, ink, 7 if path.wide else 4, true)
	for trail in trails:
		draw_fighter(trail.pose, trail.color, trail.face, trail.life / 0.16 * 0.23)
	for f in fighters:
		var g = pose(f)
		draw_contact_shadow(f, g)
		draw_fighter(g, Color("#dbc09b") if f.flash > 0 else f.color, f.face)
		if f.special_stage >= 0:
			var hue = [Color("#d7af54"), Color("#37b7f4"), Color("#d45547")][f.special_kind]
			var intensity = 1.0 if special_final(f) else 0.6
			draw_arc(g.hip, 45 + sin(phase * 19) * 5, 0, TAU, 48, hue * Color(1, 1, 1, intensity), 3, true)
			if f.special_charge > 0:
				for i in range(6):
					var d = Vector2.from_angle(i * TAU / 6 + phase * 5)
					draw_line(g.hip + d * 27, g.hip + d * 58, hue, 3, true)
		if f.focus > 0:
			draw_arc(g.hip, 35 + sin(phase * 9) * 3, 0, TAU, 40, f.color.lightened(0.7) * Color(1, 1, 1, 0.55), 2, true)
		if f.guard:
			var angle = 0 if f.face > 0 else PI
			draw_arc(g.chest, 40, angle - 1.2, angle + 1.2, 20, Color("#9dbdae"), 3, true)
		if f.attack == 13 and f.aerial_drive > 0:
			var tail = g.hip - Vector2(f.face * 55, 0)
			for n in range(3):
				var c = Color("#557f99")
				c.a = 0.55 - n * 0.13
				draw_line(tail + Vector2( - f.face * n * 18, n * 12), tail + Vector2( - f.face * (58 + n * 25), n * 12 + 5), c, 3, true)
		if f.attack >= 0 and g.extension > 0.3:
			var move = MOVES[f.attack]
			var tip = g[move.limb + ("B" if move.get("rear", false) else "A")]
			if f.attack == 11:
				tip = g.ka
			draw_arc(tip - Vector2(f.face * 15, 0), 25, -1.3, 1.3, 16, Color("#ead5a780"), 4, true)
	for e in effects:
		var color = e.color
		color.a = clampf(e.life / 0.2, 0, 1)
		draw_circle(e.p, 3, color)
	for r in impact_rings:
		var t = 1 - r.life / 0.2
		var c = r.color
		c.a = (1 - t) * 0.85
		draw_arc(r.p, 8 + t * (40 if r.heavy else 24), 0, TAU, 32, c, 3 if r.heavy else 2, true)
		for i in range(6):
			var d = Vector2.from_angle(i * TAU / 6)
			draw_line(r.p + d * (9 + t * 20), r.p + d * (16 + t * 35), c, 2, true)
	for w in power_waves:
		var t = 1 - w.life / 0.65
		var c = w.color
		c.a = (1 - t) * 0.7
		draw_arc(Vector2(w.x, FLOOR - 65), 30 + t * 105, 0, TAU, 48, c, 3, true)
		for i in range(8):
			var x = w.x + sin(i * 2.4) * 55
			var y = FLOOR - t * 150 - i * 7
			draw_line(Vector2(x, y), Vector2(x, y - 30), c, 3, true)
	for p in blood_particles:
		var red = Color("#a33c3a")
		red.a = clampf(p.life / 0.1, 0, 1) * 0.9
		draw_circle(p.p, p.radius, red)
	draw_set_transform(Vector2.ZERO)
	if ko_time > 0:
		draw_rect(Rect2(0, 0, 1280, 18), Color("#0c2029"))
		draw_rect(Rect2(0, 702, 1280, 18), Color("#0c2029"))
		var font = ThemeDB.fallback_font
		draw_string(font, Vector2(510, 190), "K N O C K O U T", HORIZONTAL_ALIGNMENT_LEFT, -1, 34, Color("#f1dec0"))
	draw_set_transform(Vector2.ZERO)
	for i in range(2):
		var f = fighters[i]
		var fraction = clampf(f.hp / f.max_hp, 0, 1)
		if i == 1 and fighters.size() > 2:
			fraction = fighters.slice(1).reduce( func(total, e): return total + e.hp, 0.0) / fighters.slice(1).reduce( func(total, e): return total + e.max_hp, 0.0)
		var x = 90.0 if i == 0 else 744.0
		var shape = PackedVector2Array([Vector2(x - 10, 34), Vector2(x + 433, 34), Vector2(x + 455, 63), Vector2(x - 10, 63)])
		if i == 1: shape = PackedVector2Array([Vector2(x + 10, 34), Vector2(x + 455, 34), Vector2(x + 455, 63), Vector2(x - 12, 63)])
		draw_colored_polygon(shape, Color("#211b16"))
		draw_polyline(shape + PackedVector2Array([shape[0]]), Color("#bd9658"), 4, true)
		var amount = 420 * fraction
		var start = x if i == 0 else x + 440 - amount
		var col = Color("#199e63") if i == 0 else Color("#bf2428")
		draw_rect(Rect2(start, 40, amount, 16), col)
		draw_rect(Rect2(start, 40, amount, 4), col.lightened(0.5))
		draw_rect(Rect2(x, 65, 420, 23), Color("#170f0bc0"))
		draw_rect(Rect2(x, 88, 420, 4), Color("#28221b"))
		draw_rect(Rect2(x if i == 0 else x + 420 - 420 * f.energy / 100, 88, 420 * f.energy / 100, 4), Color("#cfad65"))
		var portrait = Vector2(48 if i == 0 else 1232, 48)
		draw_circle(portrait, 39, Color("#201a15"))
		draw_arc(portrait, 37, 0, TAU, 60, Color("#ab8050"), 5, true)
		draw_arc(portrait, 31, 0, TAU, 60, Color("#e9cf91"), 1.5, true)
		draw_circle(portrait, 26, f.color)
		var dir = 1 if i == 0 else -1
		draw_colored_polygon(PackedVector2Array([portrait + Vector2(dir * 2, -6), portrait + Vector2(dir * 16, 6), portrait + Vector2(dir * 6, 7)]), Color("#fff8ef"))
	draw_circle(Vector2(640, 51), 50, Color("#201a17"))
	draw_arc(Vector2(640, 51), 47, 0, TAU, 80, Color("#b68c4f"), 5, true)
	draw_arc(Vector2(640, 51), 42, 0, TAU, 80, Color("#e9cf91"), 1.5, true)
	if fighters.size() >= 2:
		for e in fighters.slice(1):
			if e.hp <= 0: continue
			var sx = e.x - camera_x
			if sx < 35 or sx > 1245:
				var edge = clampf(sx, 30, 1250)
				draw_string(ThemeDB.fallback_font, Vector2(edge - 10, 250), "◀" if sx < 35 else "▶", HORIZONTAL_ALIGNMENT_LEFT, -1, 22, Color("#b65d3b"))
			elif fighters.size() > 2:
				draw_rect(Rect2(sx - 26, FLOOR - e.y - 229, 52, 7), Color("#19343e"))
				draw_rect(Rect2(sx - 25, FLOOR - e.y - 228, 50 * e.hp / e.max_hp, 5), Color("#f2ac80"))
	draw_rect(Rect2(315, 668, 630, 42), Color("#171b1bb8"))
	draw_touch_controls()

func draw_scrolling_floor(c):

	if arena_art.size() != 3: return
	var art = arena_art[arena_choice]
	var shift = fposmod(camera_x * 0.45, 2560.0)
	var floor_height = 720.0 - 480.0
	for i in range(4):
		var x = i * 1280 - shift
		if i % 2 == 1:
			c.draw_set_transform(Vector2(x + 1280, 0), 0, Vector2(-1, 1))
			c.draw_texture_rect_region(art, Rect2(0, 480, 1280, floor_height), Rect2(0, art.get_height() * 2.0 / 3.0, art.get_width(), art.get_height() / 3.0))
			c.draw_set_transform(Vector2.ZERO)
		else:
			c.draw_texture_rect_region(art, Rect2(x, 480, 1280, floor_height), Rect2(0, art.get_height() * 2.0 / 3.0, art.get_width(), art.get_height() / 3.0))
func draw_leaves():

	if running:
		for i in range(14):
			var x = fposmod(float(i) * 197 + visual_time * (18 + i % 4 * 6), 1340) - 30
			var y = 130 + fposmod(i * 53 + visual_time * (8 + i % 3), 340)
			var v = Vector2(x, y + sin(visual_time * 2 + i) * 12)
			var d = Vector2.from_angle(visual_time * 1.5 + i) * 4
			draw_colored_polygon(PackedVector2Array([v - d, v + Vector2( - d.y, d.x) * 0.5, v + d, v + Vector2(d.y, - d.x) * 0.5]), Color("#d88b4688"))

func special_ring_fraction(f):
	return clampf(f.meter / 100.0, 0.0, 1.0)

func draw_touch_controls():
	var font = ThemeDB.fallback_font
	var center = joystick_center
	draw_circle(center, 78 * control_scale, Color("#211c1888"))
	draw_arc(center, 78 * control_scale, 0, TAU, 64, Color("#d3b47baa"), 2, true)
	draw_arc(center, 49 * control_scale, 0, TAU, 48, Color("#bca16d66"), 1, true)
	for axis in [Vector2.UP, Vector2.RIGHT, Vector2.DOWN, Vector2.LEFT]:
		var q = center + axis * 60 * control_scale
		var perp = Vector2( - axis.y, axis.x) * 7 * control_scale
		draw_colored_polygon(PackedVector2Array([q + axis * 7 * control_scale, q - axis * 5 * control_scale + perp, q - axis * 5 * control_scale - perp]), Color("#d5bc89aa"))
	draw_circle(center + stick * 48 * control_scale, 29 * control_scale, Color("#b7a27cb8"))
	for name in controls:
		var pos = controls[name]
		var radius = control_radius(name)
		var pressed = name in touches.values()
		var super_kind = 1 if name == "Super1" else 2 if name == "Super2" else 0
		var metered = name == "Special" or super_kind > 0
		var charging = (name == "Special" and fighters[0].meter < 99.9) or (super_kind > 0 and not can_super(fighters[0], super_kind))
		var edge = Color("#dbc68d") if name == "Special" else Color("#75d5ff") if super_kind == 1 else Color("#ef9681") if super_kind == 2 else Color("#dac08b")
		var fill = Color("#c5d0c3aa") if pressed else Color("#241e18de")
		draw_circle(pos + Vector2(0, 4), radius + 2, Color("#07151c55"))
		draw_circle(pos, radius, fill)
		draw_arc(pos, radius, 0, TAU, 48, Color("#bb955d"), 3, true)
		draw_arc(pos, radius - 4, 0, TAU, 48, Color("#e3c38a99"), 1.5, true)
		if button_art.has(name):
			draw_texture_rect(button_art[name], Rect2(pos - Vector2.ONE * radius, Vector2.ONE * radius * 2), false, Color("#777777") if charging else Color("#ffffff") if not pressed else Color("#e5c388"))
		if metered:
			var p = fighters[0]
			var fraction = special_ring_fraction(p) if super_kind == 0 else 1.0 if can_super(p, super_kind) else clampf(float(p.points - p.milestone_used * 600) / maxf(600, super_kind * 600 - p.milestone_used * 600), 0, 0.99)
			var ring_radius = radius + 8
			draw_arc(pos, ring_radius, 0, TAU, 96, Color("#091b25"), 8, true)
			draw_arc(pos, ring_radius, 0, TAU, 96, Color("#80765b88"), 6, true)
			if fraction > 0:
				var end = - PI / 2 + TAU * fraction
				draw_arc(pos, ring_radius, - PI / 2, end, 96, edge, 6, true)
				draw_circle(pos + Vector2(cos(end), sin(end)) * ring_radius, 3, Color("#fff0ba"))
			if fraction >= 1:
				draw_arc(pos, radius + 13, 0, TAU, 96, Color("#e4cc8c33"), 3, true)
		if not button_art.has(name): draw_control_symbol(pos + Vector2(0, -7 if metered else 0), name, Color("#95846b") if charging else edge)
		if metered:
			var p = fighters[0]
			var subtext = str(int(p.meter)) + "%" if super_kind == 0 else str(maxi(next_milestone(p), super_kind * 600)) if charging else "✓"
			var width = font.get_string_size(subtext, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x
			draw_string(font, pos + Vector2( - width / 2, 23), subtext, HORIZONTAL_ALIGNMENT_LEFT, -1, 13, edge)

	if editing:
		draw_string(font, Vector2(360, 560), "Drag each control. Tap Done to save.", HORIZONTAL_ALIGNMENT_LEFT, -1, 20, Color.WHITE)

func self_test():
	seed(1234)
	running = true
	watch = true
	practice = false
	var samples = 0
	for index in range(20000):
		if over:
			break
		var dt = 1.0 / 120
		var a = fighters[0]
		var b = fighters[1]
		advance(a, ai_move(a, b, dt), dt)
		advance(b, ai_move(b, a, dt), dt)
		a.face = 1 if b.x > a.x else -1
		b.face = - a.face
		var contacts = []
		for pair in [[a, b], [b, a]]:
			var contact = find_contact(pair[0], pair[1])
			if not contact.is_empty():
				contacts.append(contact)
		for contact in contacts:
			apply_contact(contact)
		for f in fighters:
			var geometry = pose(f)
			for key in geometry:
				if geometry[key] is Vector2:
					assert (geometry[key].is_finite(), "Invalid joint")
			assert (f.energy >= 0 and f.energy <= 100, "Invalid stamina")
			assert (f.hp >= 0 and f.hp <= MAX_HP, "Invalid health")
		samples += 1
		if a.hp <= 0 or b.hp <= 0:
			over = true
	assert (hits > 10, "AI did not fight")
	assert (fighters[0].hp < MAX_HP and fighters[1].hp < MAX_HP, "Both fighters must deal damage")
	reset_match()
	running = true
	for index in range(3):
		fighters[0].attack = -1
		fighters[0].cooldown = 0
		action(fighters[0], "Punch")
		assert (fighters[0].attack == index, "Punch cycle failed")

	reset_match()
	running = true
	handle_pointer(4, joystick_center + Vector2(50, 0), true)
	handle_pointer(5, controls.Punch, true)
	assert (stick.x > 0.5 and fighters[0].attack == 0, "Multitouch failed")
	handle_pointer(5, controls.Punch, false)
	assert (stick.x > 0.5, "Attack release interrupted movement")
	handle_pointer(4, joystick_center, false)
	assert (stick == Vector2.ZERO, "Joystick remained held")

	for move_id in range(MOVES.size()):
		reset_match()
		running = true
		var a = fighters[0]
		var b = fighters[1]
		a.x = 600
		b.x = 720
		a.attack = move_id
		a.attack_t = MOVES[move_id].duration * 0.5
		var m = MOVES[move_id]
		var c = {"a": a, "b": b, "move": m, "point": Vector2(680, 350), "id": move_id}
		apply_contact(c)
		assert (b.reaction == m.reaction, "Wrong hit reaction")
		assert (b.hp < MAX_HP, "Damage missing")

	reset_match()
	running = true
	var a = fighters[0]
	var b = fighters[1]
	b.guard = true
	b.parry = 0.1
	apply_contact({"a": a, "b": b, "move": MOVES[0], "point": Vector2(700, 350), "id": 0})
	assert (b.hp == MAX_HP and a.stun > 0, "Parry failed")

	var before_position = controls.Punch
	controls.Punch = Vector2(950, 570)
	save_settings()
	controls.Punch = Vector2.ZERO
	load_settings()
	assert (controls.Punch == Vector2(950, 570), "Control persistence failed")
	controls.Punch = before_position
	save_settings()
	assert (run_v2_tests() == true, "V2 verification failed")
	assert (run_polish_tests(), "Polish verification failed")
	print("SELF_TEST_PASS samples=", samples, " punches=3 directional=valid special=6 meter=60seconds retreat=valid dash=valid KO=valid feet=valid")
	audio.stop()
	for player in sound_players:
		player.stop()
		player.stream = null
	sound_bank.clear()
	get_tree().call_deferred("quit", 0)

func draw_arena_on(c):
	if arena_art.size() == 3:
		c.draw_texture_rect(arena_art[arena_choice], Rect2(0, 0, 1280, 720), false)
		draw_scrolling_floor(c)

func foot_vertices(position, angle, direction):
	return Foot.vertices(position, angle, direction)

func draw_foot(position, angle, direction, color):
	var forward = Vector2(cos(angle) * direction, sin(angle))
	rounded_line(position - forward * 2, position + forward * 8, 10, color)

func draw_control_symbol(center, name, color):
	match name:
		"Super1":
			var lightning = PackedVector2Array([center + Vector2(1, -20), center + Vector2(-13, 2), center + Vector2(-2, 2), center + Vector2(-7, 20), center + Vector2(15, -5), center + Vector2(4, -5)])
			draw_colored_polygon(lightning, color)
		"Super2":
			var dragon = PackedVector2Array([center + Vector2(-19, -15), center + Vector2(-5, -8), center + Vector2(0, -19), center + Vector2(6, -8), center + Vector2(18, -14), center + Vector2(13, 0), center + Vector2(4, 10), center + Vector2(0, 19), center + Vector2(-5, 10), center + Vector2(-13, 0)])
			draw_polyline(dragon, color, 3, true)
			draw_line(center + Vector2(-7, -2), center + Vector2(7, -2), color, 3, true)
		"Dash":
			for shift in [-8, 8]:
				draw_polyline(PackedVector2Array([center + Vector2(shift - 8, -10), center + Vector2(shift + 4, 0), center + Vector2(shift - 8, 10)]), color, 3, true)
		"Jump":
			draw_polyline(PackedVector2Array([center + Vector2(-11, 1), center + Vector2(0, -13), center + Vector2(11, 1)]), color, 3, true)
			draw_line(center + Vector2(0, -10), center + Vector2(0, 13), color, 3, true)
		"Special":
			var star = PackedVector2Array()
			for i in range(9):
				var angle = i * PI / 4
				star.append(center + Vector2.from_angle(angle) * (14 if i % 2 == 0 else 5))
			draw_polyline(star, color, 2.5, true)
		_:
			var icon_points = []
			if name == "Punch":
				icon_points = [center + Vector2(-18, 9), center + Vector2(-6, 0), center + Vector2(6, -5)]
				draw_rect(Rect2(center + Vector2(2, -14), Vector2(18, 17)), color, false, 3)
				for x in [7, 13]: draw_line(center + Vector2(x, -14), center + Vector2(x, -5), color, 2, true)
			elif name == "Kick":
				icon_points = [center + Vector2(-13, -13), center + Vector2(-2, 3), center + Vector2(18, -9)]
			else:
				icon_points = [center + Vector2(-16, 3), center + Vector2(0, -4), center + Vector2(17, 3)]
			draw_polyline(PackedVector2Array(icon_points), color, 5, true)
			draw_circle(icon_points[-1], 4, color)



func control_radius(name):
	return (50.0 if name == "Punch" else 35.0 if name in ["Super1", "Super2", "Special"] else 38.0) * control_scale




func run_v2_tests():
	reset_match()
	running = true
	watch = false
	practice = true
	partner = "Stationary"
	stick = Vector2(1, 1)
	action(fighters[0], "Punch")
	assert (fighters[0].attack == 10, "Diagonal forward-down body punch failed")
	fighters[0].attack = -1
	stick = Vector2(0, -1)
	action(fighters[0], "Punch")
	assert (fighters[0].attack == 6, "Up-punch uppercut failed")
	fighters[0].attack = -1
	action(fighters[0], "Kick")
	assert (fighters[0].attack == 12, "Up-kick high kick failed")
	reset_match()
	running = true
	practice = true
	partner = "Stationary"
	watch = false
	fighters[0].x = 600
	fighters[1].x = 700
	action(fighters[0], "Special")
	assert (fighters[0].meter == 0 and fighters[0].special_stage == 0, "Special did not consume meter")
	for iteration in range(1000):
		update_game(1.0 / 120)
		if fighters[0].special_stage < 0:
			break
	assert (special_events == [10, 1, 2, 5, 6, 16], "Special choreography differs from requested sequence")
	assert (fighters[1].vx > 100 or fighters[1].y > 0 or fighters[1].reaction == "launch" or fighters[1].hp < MAX_HP, "Finisher did not launch")
	var before = special_events.size()
	action(fighters[0], "Special")
	assert (special_events.size() == before, "Special retriggered without meter")
	reset_match()
	running = true
	practice = true
	partner = "Stationary"
	fighters[0].meter = 0
	for iteration in range(120):
		update_game(0.5)
	assert (is_equal_approx(fighters[0].meter, 100.0), "Meter must refill in 60 real gameplay seconds")
	reset_match()
	running = true
	practice = false
	fighters[0].x = 600
	fighters[1].x = 700
	for i in range(3):
		apply_contact({"a": fighters[0], "b": fighters[1], "move": MOVES[1], "point": Vector2(680, 400), "id": 1})
	assert (fighters[1].retreat >= 1.4, "Beaten AI did not retreat")
	fighters[1].stun = 0
	assert (ai_move(fighters[1], fighters[0], 0.016) == - fighters[1].face, "AI retreat direction incorrect")
	reset_match()
	running = true
	action(fighters[0], "Dash")
	assert (fighters[0].dash > 0 and absf(fighters[0].vx) > 600, "Dash failed")
	reset_match()
	running = true
	practice = false
	watch = false
	fighters[1].hp = 0
	update_game(0.016)
	assert (ko_time > 0 and running, "KO should play before ending match")
	for iteration in range(200):
		update_game(0.02)
		if not running:
			break
	assert (over and not running, "KO cinematic did not finish")
	reset_match()
	for f in fighters:
		for move_id in [-1, 0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12]:
			f.attack = move_id
			f.attack_t = MOVES[move_id].duration * 0.5 if move_id >= 0 else 0
			var g = pose(f)
			assert (maxf(maxf(foot_vertices(g.footA, g.toeA, f.face)[0].y, foot_vertices(g.footA, g.toeA, f.face)[1].y), foot_vertices(g.footA, g.toeA, f.face)[2].y) <= FLOOR + 0.01, "Front sole penetrates floor")
			assert (maxf(maxf(foot_vertices(g.footB, g.toeB, f.face)[0].y, foot_vertices(g.footB, g.toeB, f.face)[1].y), foot_vertices(g.footB, g.toeB, f.face)[2].y) <= FLOOR + 0.01, "Rear sole penetrates floor")
	reset_match()
	running = true
	practice = false
	watch = false
	fighters[0].x = 600
	fighters[1].x = 700
	fighters[1].attack = 0
	fighters[1].attack_t = 0.01
	stick = Vector2(-1, 0)
	tick(0.01)
	assert (fighters[0].guard, "Holding back did not auto guard")
	reset_match()
	running = true
	stick = Vector2(-1, -1)
	action(fighters[0], "Dash")
	assert (fighters[0].evade == "backflip", "Directional backflip failed")
	reset_match()
	running = true
	fighters[0].y = 100
	fighters[0].x = 70
	action(fighters[0], "jump")
	assert (fighters[0].vy > 400 and fighters[0].vx > 0, "Wall rebound failed")
	reset_match()
	running = true
	stick = Vector2(-1, 0)
	action(fighters[0], "Dash")
	assert (fighters[0].evade == "" and fighters[0].dash > 0, "Backward dash must step without rolling")
	reset_match()
	running = true
	var tap = InputEventScreenTouch.new()
	tap.index = 12
	tap.position = controls.Punch
	tap.pressed = true
	_input(tap)
	var emulated = InputEventMouseButton.new()
	emulated.device = -1
	emulated.position = controls.Punch
	emulated.button_index = MOUSE_BUTTON_LEFT
	emulated.pressed = true
	_input(emulated)
	assert (fighters[0].attack == 0 and fighters[0].queue == "", "Touch caused a duplicate attack")
	print("V2_TESTS_PASS")
	return true

func run_polish_tests():
	reset_match()
	running = true
	var a = fighters[0]
	var b = fighters[1]
	a.x = 600
	b.x = 700
	action(a, "Dash")
	apply_contact({"a": b, "b": a, "move": MOVES[1], "point": Vector2(620, 420), "id": 1})
	assert (a.dash == 0 and a.evade == "" and a.invulnerable == 0, "Dash was not cancelled by contact")
	advance(a, 1, 0.016)
	assert (a.vx < 0 and a.stun > 0, "Dash overwrote recoil")
	reset_match()
	running = true
	a = fighters[0]
	b = fighters[1]
	a.x = 600
	b.x = 700
	action(a, "Special")
	advance(a, 0, 0.05)
	apply_contact({"a": b, "b": a, "move": MOVES[0], "point": Vector2(620, 420), "id": 0})
	var paused_time = a.attack_t
	advance(a, 0, 0.02)
	assert (is_equal_approx(a.attack_t, paused_time), "Special timer advanced in stun")
	assert (find_contact(a, b).is_empty(), "Stunned Special can still hit")
	for i in range(500):
		advance(a, 0, 0.01)
		if a.special_stage < 0:
			break
	assert (a.special_stage < 0 and special_events == [10, 1, 2, 5, 6, 16], "Special did not resume full sequence")
	for value in [0.0, 50.0, 100.0]:
		a.meter = value
		assert (is_equal_approx(special_ring_fraction(a), value / 100.0), "Wrong ring fraction")
	reset_match()
	a = fighters[0]
	b = fighters[1]
	a.attack = 0
	a.attack_t = MOVES[0].duration * 0.5
	assert (find_contact(a, b).is_empty(), "Distant punch made contact")
	a.attack = -1
	var before = pose(a).handA
	begin_attack(a, 3)
	assert (before.distance_to(pose(a).handA) < 0.01, "Attack pose snapped on entry")
	assert (sound_bank.size() == 10, "Missing effects")
	for key in sound_bank:
		assert (sound_bank[key] != null and sound_bank[key].get_length() > 0, "Invalid audio")
	print("POLISH_TESTS_PASS dash_recoil=valid special_pause_resume=valid ring=0_50_100 transitions=valid sound_effects=10")
	return true
