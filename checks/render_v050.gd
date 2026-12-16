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
	g.sound_enabled = false
	g.start_match()
	g.practice = true
	g.partner = "Stationary"
	g.fighters[0].x = 550
	g.fighters[1].x = 665
	for i in range(3):
		g.arena_choice = i
		g.arena_canvas.queue_redraw()
		g.arena_title.text = "WUXIA  /  " + g.arena_names[i].to_upper()
		for j in range(30): g.update_game(1.0 / 60)
		await shot("Wuxia-v050-Arena-" + str(i + 1))
	g.fighters[0].x = 950
	g.fighters[1].x = 1250
	g.camera_x = 310
	g.stick = Vector2(1, 0)
	g.action(g.fighters[0], "SkyKick")
	g.stick = Vector2.ZERO
	for i in range(24): g.update_game(1.0 / 60)
	await shot("Wuxia-v050-SkyKick")
	g.return_to_selection()
	g.menu_mode.select(4)
	g.start_match()
	g.arena_choice = 1
	g.arena_canvas.queue_redraw()
	g.arena_title.text = "WUXIA  /  EMBER COURTYARD"
	g.fighters[1].x = g.fighters[0].x + 150
	g.fighters[2].x = g.fighters[0].x - 150
	for j in range(14): g.update_game(1.0 / 60)
	await shot("Wuxia-v050-Survival")
	print("RENDER_V050_PASS")
	quit()
