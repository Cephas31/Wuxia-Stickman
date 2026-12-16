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
	g.fighters[0].x = 600
	g.fighters[1].x = 680
	for value in [0, 600, 1200]:
		g.fighters[0].points = value
		g.update_labels()
		await shot("Wuxia-v060-Meter-" + str(value))
	for kind in ["Special", "Super1", "Super2"]:
		g.reset_match()
		g.running = true
		g.practice = true
		g.partner = "Stationary"
		g.fighters[0].points = 1200
		g.fighters[0].x = 600
		g.fighters[1].x = 680
		g.action(g.fighters[0], kind)
		for i in range(600):
			g.update_game(1.0 / 60)
			var f = g.fighters[0]
			if g.special_final(f) and f.attack_t >= g.MOVES[f.attack].duration * 0.5:
				await shot("Wuxia-v060-" + kind)
				break
	print("NATIVE_SUPER_RENDER_PASS")
	quit()
