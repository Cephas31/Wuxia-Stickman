extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var g = load("res://Main.tscn").instantiate()
	root.add_child(g)
	await process_frame
	g.set_physics_process(false)
	g.sound_enabled = false
	g.vibration_enabled = false
	var total_hits = 0
	var retreats = 0
	var ko_count = 0
	var timeouts = 0
	var frames = 0
	var special_count = 0
	for trial in range(12):
		seed(100 + trial)
		g.reset_match()
		g.running = true
		g.watch = true
		g.practice = false
		var ko_seen = false
		var hp_at_ko = []
		for step in range(60 * 125):
			g.update_game(1.0 / 60)
			frames += 1
			for f in g.fighters:
				assert (is_finite(f.x) and is_finite(f.y) and f.hp >= 0 and f.hp <= 350 and f.meter >= 0 and f.meter <= 100)
			if g.ko_time > 0:
				if not ko_seen:
					ko_seen = true
					hp_at_ko = [g.fighters[0].hp, g.fighters[1].hp]
				assert (hp_at_ko == [g.fighters[0].hp, g.fighters[1].hp])
			if not g.running: break
		assert (g.over)
		assert (g.hits > 0)
		total_hits += g.hits
		retreats += g.retreat_events
		special_count += g.special_events.size()
		if ko_seen: ko_count += 1
		else: timeouts += 1
		print("MATCH ", trial, " result=", g.round_result, " hits=", g.hits, " retreats=", g.retreat_events, " seconds_remaining=", g.round_remaining)
	g.reset_match()
	g.watch = false
	g.practice = true
	g.partner = "Stationary"
	g.running = true
	g.fighters[0].x = 600
	g.fighters[1].x = 680
	var t = InputEventScreenTouch.new()
	t.index = 2
	t.position = g.controls.Special
	t.pressed = true
	g._input(t)
	assert (g.fighters[0].special_stage == 0)
	t.pressed = false
	g._input(t)
	for i in range(600): g.update_game(1.0 / 60)
	assert (g.special_events.size() == 6 and g.fighters[0].special_stage < 0)
	print("REVIEW_PASS frames=", frames, " hits=", total_hits, " retreats=", retreats, " KOs=", ko_count, " timeouts=", timeouts, " special_stages=", special_count, " touch_special=", g.special_events)
	quit()
