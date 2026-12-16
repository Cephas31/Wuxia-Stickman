extends SceneTree
func _initialize(): call_deferred("run")
func prepare(g):
	g.reset_match()
	g.running = true
	g.practice = true
	g.watch = false
	g.campaign_active = false
	g.selected_mode = 1
	g.partner = "Stationary"
	g.fighters[0].x = 600
	g.fighters[1].x = 680
func tap(g, name, id = 1):
	g.handle_pointer(id, g.controls[name], true)
	g.handle_pointer(id, g.controls[name], false)
func run():
	var g = load("res://Main.tscn").instantiate()
	root.add_child(g)
	await process_frame
	g.set_physics_process(false)
	g.sound_enabled = false
	g.vibration_enabled = false
	for side in [-1, 1]:
		prepare(g)
		var a = g.fighters[0]
		var b = g.fighters[1]
		b.x = a.x + side * 80
		a.face = - side
		g.stick = Vector2(side, 0)
		tap(g, "Punch")
		assert (a.face == side)
		g.stick = Vector2.ZERO
		for i in range(40): g.update_game(1.0 / 60)
		assert (g.hits > 0, "Mirror contact failed")
		print("MIRROR ", side, " contacts=", g.hits)
	prepare(g)
	tap(g, "Punch")
	tap(g, "Punch")
	tap(g, "Punch")
	for i in range(110): g.update_game(1.0 / 60)
	assert (g.attack_history.slice(0, 3) == [0, 1, 2], "Triple punch buffered order failed")
	print("TRIPLE_TAP ", g.attack_history)
	prepare(g)
	g.handle_pointer(2, g.controls.Punch, true)
	for i in range(65): g.update_game(1.0 / 60)
	g.handle_pointer(2, g.controls.Punch, false)
	assert (7 in g.attack_history)
	print("HOLD_PUNCH ", g.attack_history)
	for side in [-1, 1]:
		prepare(g)
		var a = g.fighters[0]
		var b = g.fighters[1]
		a.x = 1000
		b.x = a.x + side * 290
		g.stick = Vector2(side, 0)
		g.handle_pointer(4, g.controls.Kick, true)
		var origin = a.x
		var max_height = 0.0
		for i in range(100):
			g.update_game(1.0 / 60)
			max_height = maxf(max_height, a.y)
		g.handle_pointer(4, g.controls.Kick, false)
		assert (13 in g.attack_history and max_height > 20 and absf(a.x - origin) > 170)
		assert (g.hits > 0, "Flying kick must make real contact")
		print("SKYRIDER ", side, " travel=", absf(a.x - origin), " height=", max_height, " contacts=", g.hits)
	prepare(g)
	tap(g, "Dash")
	for i in range(8): g.update_game(1.0 / 60)
	tap(g, "Dash")
	assert (g.fighters[0].dash_total >= 0.299)
	print("DOUBLE_DASH_PASS")
	g.return_to_selection()
	g.menu_mode.select(4)
	g.start_match()
	assert (g.fighters.size() == 3)
	var p = g.fighters[0]
	var left = g.fighters[2]
	var right = g.fighters[1]
	assert (left.x < p.x and right.x > p.x)

	for i in range(90): g.update_game(1.0 / 60)
	assert (left.x > 700 and right.x < 1500)

	left.hp = 0
	g.tick(0.016)
	assert (g.ko_time == 0 and g.running and left.reaction == "ko")
	right.hp = 0
	g.tick(0.016)
	assert (g.ko_time > 0)
	for i in range(190): g.update_game(1.0 / 60)
	assert (g.over and g.campaign_next)
	g.start_match()
	assert (g.stage == 2 and g.fighters.size() == 3)

	p = g.fighters[0]
	left = g.fighters[2]
	right = g.fighters[1]
	left.x = p.x - 75
	right.x = p.x + 75
	g.stick = Vector2(-1, 0)
	g.action(p, "Punch")
	assert (p.face == -1)
	p.attack = -1
	p.cooldown = 0
	g.stick = Vector2(1, 0)
	g.action(p, "Punch")
	assert (p.face == 1)

	prepare(g)
	p = g.fighters[0]
	p.x = 1500
	g.fighters[1].x = 1840
	for i in range(60): g.update_game(1.0 / 60)
	assert (g.camera_x > 800 and g.arena_canvas.position == Vector2.ZERO)
	print("DUAL_DIRECTION_PASS two_sided_survival=valid wave_completion=valid camera=", g.camera_x)
	quit()
