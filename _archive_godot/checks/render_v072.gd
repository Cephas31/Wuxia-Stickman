extends SceneTree
func _initialize(): call_deferred("run")
func shot(name):
	await process_frame
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(OS.get_environment("CAPTURE_PATH") + "/" + name + ".png")
func run():
	var g = load("res://Main.tscn").instantiate()
	root.add_child(g)
	await process_frame
	g.set_physics_process(false)
	g.control_defaults()
	g.control_scale = 1.0
	g.sound_enabled = false
	g.music_enabled = false
	g.style_choice = 0
	g.enemy_choice = 2
	g.arena_choice = 0
	g.arena_canvas.queue_redraw()
	await shot("Wuxia-v072-Selection")
	g.start_match()
	g.fighters[0].points = 1200
	g.practice = true
	g.partner = "Stationary"
	for i in range(45): g.update_game(1.0 / 60)
	g.practice = false
	g.camera_x = 0
	for j in range(2):
		var f = g.fighters[j]
		f.x = 440 if j == 0 else 825
		f.motion = g.Motion.new_motion(f)
		f.motion.state = "guard"
		f.pose_from = {}
	g.update_labels()
	for i in range(3):
		g.arena_choice = i
		g.arena_canvas.queue_redraw()
		await shot("Wuxia-v072-Arena-" + str(i + 1))
	g.settings_panel.show()
	await shot("Wuxia-v072-Settings")
	g.settings_panel.hide()
	g.arena_choice = 0
	g.arena_canvas.queue_redraw()
	g.fighters[0].x = 600
	g.fighters[1].x = 680
	g.practice = true
	g.partner = "Stationary"
	g.action(g.fighters[0], "Super2")
	for i in range(600):
		g.update_game(1.0 / 60)
		var f = g.fighters[0]
		if g.special_final(f) and f.attack_t >= g.MOVES[f.attack].duration * 0.5:
			await shot("Wuxia-v072-Super")
			break
	print("CINEMATIC_RENDER_PASS")
	quit()
