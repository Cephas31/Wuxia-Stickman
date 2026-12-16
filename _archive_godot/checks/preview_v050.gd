extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var g = load("res://Main.tscn").instantiate()
	root.add_child(g)
	await process_frame
	g.set_physics_process(false)
	g.sound_enabled = false
	g.start_match()
	g.practice = true
	g.partner = "Stationary"
	g.fighters[0].x = 950
	g.fighters[1].x = 1250
	g.camera_x = 310
	var directory = OS.get_environment("CAPTURE_PATH") + "/v050-frames"
	DirAccess.make_dir_recursive_absolute(directory)
	for n in range(180):
		if n == 10:
			g.stick = Vector2(1, 0)
			g.action(g.fighters[0], "SkyKick")
			g.stick = Vector2.ZERO
		if n == 80:
			g.return_to_selection()
			g.menu_mode.select(4)
			g.start_match()
			g.arena_choice = 1
			g.arena_canvas.queue_redraw()
			g.arena_title.text = "WUXIA / EMBER COURTYARD"
			g.fighters[1].x = g.fighters[0].x + 145
			g.fighters[2].x = g.fighters[0].x - 145
		if n == 103:
			g.stick = Vector2(-1, 0)
			g.action(g.fighters[0], "Punch")
			g.action(g.fighters[0], "Punch")
			g.stick = Vector2.ZERO
		if n == 140:
			g.stick = Vector2(1, 0)
			g.action(g.fighters[0], "Kick")
			g.stick = Vector2.ZERO
		for i in range(2): g.update_game(1.0 / 60)
		await process_frame
		await RenderingServer.frame_post_draw
		root.get_texture().get_image().save_png(directory + "/%04d.png" % n)
	quit()
