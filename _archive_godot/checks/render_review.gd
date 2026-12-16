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
	await shot("Wuxia-v040-Selection")
	g.start_match()
	g.practice = true
	g.partner = "Stationary"
	g.fighters[0].x = 550
	g.fighters[1].x = 730
	for i in range(3):
		g.arena_choice = i
		g.arena_canvas.queue_redraw()
		g.arena_title.text = "WUXIA  /  " + g.arena_names[i].to_upper()
		g.update_labels()
		for j in range(30): g.update_game(1.0 / 60)
		await shot("Wuxia-v040-Arena-" + str(i + 1))
	g.fighters[0].x = 600
	g.fighters[1].x = 680
	g.action(g.fighters[0], "Special")
	for i in range(12): g.update_game(1.0 / 60)
	await shot("Wuxia-v040-Power")
	print("RENDER_REVIEW_PASS")
	quit()
