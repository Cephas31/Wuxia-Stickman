extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var g = load("res://Main.tscn").instantiate()
	root.add_child(g)
	await process_frame
	g.set_physics_process(false)
	g.sound_enabled = false
	g.vibration_enabled = false
	var all_contacts = 0
	var total_frames = 0

	for style in range(4):
		g.style_choice = style
		g.enemy_choice = (style + 1) % 4
		g.arena_choice = style % 3
		g.reset_match()
		g.running = true
		g.watch = true
		g.practice = false
		g.campaign_active = false
		seed(100 + style)
		for i in range(7500):
			g.update_game(1.0 / 60)
			total_frames += 1
			for f in g.fighters:
				assert (is_finite(f.x) and is_finite(f.y) and f.hp >= 0 and f.hp <= 350)
			if not g.running: break
		assert (g.over and g.hits > 0)
		all_contacts += g.hits
		print("STYLE ", style, " hits=", g.hits, " result=", g.round_result)

	for style in range(4):
		g.style_choice = style
		g.reset_match()
		g.running = true
		g.watch = false
		g.practice = true
		g.partner = "Stationary"
		g.fighters[0].x = 600
		g.fighters[1].x = 680
		g.action(g.fighters[0], "Special")
		assert (g.fighters[0].focus > 0 and g.power_waves.size() == 1)
		for i in range(600):
			g.update_game(1.0 / 60)
			if g.fighters[0].special_stage < 0: break
		assert (g.special_events == [10, 1, 2, 5, 6, 16])
		assert (g.hits >= 5 and g.fighters[1].y > 0 or g.fighters[1].reaction == "launch")
		print("SPECIAL ", style, " contacts=", g.hits)

	g.return_to_selection()
	g.menu_mode.select(3)
	g.start_match()
	assert (g.stage == 1 and g.campaign_active)
	var wins_before = g.wins
	for round_number in range(1, 4):
		g.fighters[1].hp = 0
		g.finish_round()
		assert (g.stage == round_number)
		if round_number < 3:
			assert (g.campaign_next)
			g.start_match()
	assert (g.overlay_title.text == "Tournament champion" and g.wins == wins_before + 3)
	g.return_to_selection()
	g.menu_mode.select(4)
	g.start_match()
	g.fighters[0].hp = 125
	assert (g.fighters.size() == 3)
	for rival in g.fighters.slice(1): rival.hp = 0
	g.finish_round()
	assert (g.campaign_next and g.best_survival >= 1)
	g.start_match()
	assert (g.stage == 2 and g.fighters[0].hp == 190)
	var hp = g.fighters[0].hp
	g.pause_game()
	g.start_match()
	assert (g.fighters[0].hp == hp and g.stage == 2)
	g.return_to_selection()
	assert ( not g.running and not g.menu_mode.disabled)
	print("BATCH3_PASS frames=", total_frames, " contacts=", all_contacts, " tournament=3 survival_carry=190 resume=valid selection=valid")
	quit()
