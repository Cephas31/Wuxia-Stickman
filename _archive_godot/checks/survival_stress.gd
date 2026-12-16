extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var g = load("res://Main.tscn").instantiate()
	root.add_child(g)
	await process_frame
	g.set_physics_process(false)
	g.sound_enabled = false
	g.vibration_enabled = false
	g.return_to_selection()
	g.menu_mode.select(4)
	g.start_match()
	for side in [-1, 1]:
		g.return_to_selection()
		g.menu_mode.select(4)
		g.start_match()
		var p = g.fighters[0]
		var rival = g.fighters[2] if side < 0 else g.fighters[1]
		rival.x = p.x + side * 80
		for e in g.fighters.slice(1):
			e.think = 100
			e.plan = "approach"
		g.stick = Vector2(side, 0)
		var hp = rival.hp
		g.action(p, "Punch")
		g.stick = Vector2.ZERO
		for i in range(35): g.update_game(1.0 / 60)
		assert (rival.hp < hp, "Player must hit selected side in survival")
	print("SURVIVAL_PLAYER_REAL_LEFT_RIGHT_PASS")
	g.return_to_selection()
	g.menu_mode.select(4)
	g.start_match()

	var left_damage = false
	var right_damage = false
	for i in range(7200):
		var old = g.fighters[0].hp
		g.update_game(1.0 / 60)
		if g.fighters[0].hp < old:
			if g.fighters[2].hit: left_damage = true
			if g.fighters[1].hit: right_damage = true
		for f in g.fighters:
			assert (is_finite(f.x) and is_finite(f.y) and f.hp >= 0)
		if not g.running: break
	assert (left_damage and right_damage and g.over)
	print("SURVIVAL_AI_TWO_SIDES_PASS hits=", g.hits, " result=", g.round_result)
	quit()
