extends SceneTree
var failed = false
func check(ok, message):
	if not ok:
		failed = true
		push_error(message)
func _initialize(): call_deferred("run")
func run():
	var game = load("res://Main.tscn").instantiate()
	root.add_child(game)
	await process_frame
	game.set_physics_process(false)
	game.headless_test = true
	game.running = true
	var samples = 0
	for face in [1, -1]:
		for id in range(game.MOVES.size()):
			game.reset_match()
			var f = game.fighters[0]
			f.face = face
			f.attack = id
			f.y = 90 if id in [9, 11, 13, 16, 17] else 0
			for step in range(101):
				f.attack_t = game.MOVES[id].duration * step / 100.0
				var g = game.target_pose(f)
				for key in g:
					if g[key] is Vector2: check(g[key].is_finite(), "Nonfinite pose")
				for pair in [["sa", "ea", 39], ["ea", "handA", 39], ["sb", "eb", 39], ["eb", "handB", 39], ["hip", "ka", 53], ["ka", "footA", 53], ["hip", "kb", 53], ["kb", "footB", 53]]:
					check(g[pair[0]].distance_to(g[pair[1]]) <= pair[2] + 0.2, "Stretched limb id=" + str(id) + " step=" + str(step))
				for joint in ["ka", "kb"]:
					check(g[joint].y <= 498.0, "Knee penetrates ground id=" + str(id) + " frame=" + str(step))
				for pair in [["footA", g.toeA], ["footB", g.toeB]]:
					for point in game.foot_vertices(g[pair[0]], pair[1], face): check(point.y <= 505.01, "Sole penetrates floor")
				samples += 1
	for id in range(game.MOVES.size()):
		game.reset_match()
		var attacker = game.fighters[0]
		var defender = game.fighters[1]
		attacker.x = 600
		attacker.attack = id
		attacker.y = 60 if id in [9, 13, 16] else 155 if id == 17 else 40 if id == 11 else 0
		attacker.attack_t = game.MOVES[id].duration * 0.54
		var found = false
		for gap in range(42, 151, 2):
			defender.x = 600 + gap
			attacker.hit = false
			attacker.last_tip = Vector2.ZERO
			var contact = game.find_contact(attacker, defender)
			if not contact.is_empty(): found = true;break
		check(found, "No real contact possible for move " + str(id))
	game.reset_match()
	var a = game.fighters[0]
	for id in [0, 1, 7, 10]:
		a.attack = id
		a.attack_t = game.MOVES[id].duration * 0.54
		var g = game.target_pose(a)
		var rear = game.MOVES[id].get("rear", false)
		var shoulder = g.sb if rear else g.sa
		var elbow = g.eb if rear else g.ea
		var hand = g.handB if rear else g.handA
		check(shoulder.distance_to(hand) > 77.9 and game.segment_distance(elbow, shoulder, hand) < 0.25, "Straight strike not extended")
	a.attack = 12
	a.attack_t = game.MOVES[12].duration * 0.54
	var g = game.target_pose(a)
	check(g.footA.y < g.head.y + 15 and g.hip.distance_to(g.footA) > 100, "High kick shape incorrect")
	a.attack = 9
	a.y = 90
	a.attack_t = game.MOVES[9].duration * 0.54
	g = game.target_pose(a)
	check(absf(g.footA.y - g.hip.y) < 15 and g.hip.distance_to(g.footA) > 104, "Flying side kick must extend horizontally")
	check(g.kb.y > g.hip.y + 25 and g.hip.distance_to(g.footB) < 40, "Flying kick trailing leg not tucked")
	a.attack = 8
	a.y = 0
	a.attack_t = game.MOVES[8].duration * 0.54
	g = game.target_pose(a)
	check(g.hip.y > 455 and g.footA.y > 490, "Sweep is not low")
	a.attack = 11
	a.y = 90
	a.attack_t = game.MOVES[11].duration * 0.54
	g = game.target_pose(a)
	check(g.ka.x > g.hip.x + 50 and g.ka.y < g.hip.y - 12 and g.footA.x < g.ka.x - 30, "Knee finisher pose incorrect")
	game.reset_match()
	var actor = game.fighters[0]
	for step in range(21):
		actor.land = 0.2 * step / 20.0
		var landing = game.target_pose(actor)
		check(landing.ka.y <= 498 and landing.kb.y <= 498, "Landing knee enters floor")
		for pair in [["footA", landing.toeA], ["footB", landing.toeB]]:
			for vertex in game.foot_vertices(landing[pair[0]], pair[1], 1): check(vertex.y <= 505.01, "Landing sole enters floor")

	game.reset_match()
	a = game.fighters[0]
	var b = game.fighters[1]
	var c = {"a": a, "b": b, "move": game.MOVES[0], "point": Vector2(700, 350), "id": 0}
	b.guard = true
	b.parry = 0.1
	game.apply_contact(c)
	check(game.blood_particles.is_empty(), "Parry emitted blood")
	b.parry = 0
	game.apply_contact(c)
	check(game.blood_particles.is_empty(), "Block emitted blood")
	b.guard = false
	game.apply_contact(c)
	check(game.blood_particles.size() == 3, "Light hit must emit exactly three small droplets")
	game.apply_contact({"a": b, "b": a, "move": game.MOVES[5], "point": Vector2(440, 390), "id": 5})
	check(game.blood_particles.size() == 8, "Opponent hit missing blood feedback")
	for i in range(50): game.spawn_blood(Vector2(500, 300), 1, 20)
	check(game.blood_particles.size() == 40, "Blood particle cap exceeded")
	game.advance_blood(0.5)
	check(game.blood_particles.is_empty(), "Blood does not expire")
	game.reset_match()
	check(game.countdown_text() == "2:00", "Initial countdown format wrong")
	game.running = false
	game.update_game(1)
	check(game.round_remaining == 120, "Paused timer changed")
	game.running = true
	game.practice = false
	game.watch = false
	game.fighters[0].x = 200
	game.fighters[1].x = 1100
	game.fighters[1].think = 100
	game.fighters[1].plan = "guard"
	game.round_remaining = 61
	game.update_game(0.25)
	check(is_equal_approx(game.round_remaining, 60.75) and game.countdown_text() == "1:01", "Countdown rounding wrong")
	game.fighters[0].special_stage = 0
	game.fighters[0].attack = 0
	var before = game.round_remaining
	game.update_game(0.1)
	check(is_equal_approx(before - game.round_remaining, 0.1), "Slow motion distorted real-time countdown")
	game.reset_match()
	game.running = true
	game.practice = true
	game.round_remaining = 0.1
	game.update_game(0.2)
	check(game.running and not game.over and game.countdown_text() == "∞", "Practice must be untimed")
	for draw in [false, true]:
		game.reset_match()
		game.running = true
		game.practice = false
		game.fighters[0].x = 200
		game.fighters[1].x = 1100
		game.fighters[1].think = 100
		game.fighters[1].plan = "guard"
		game.fighters[1].hp = 350 if draw else 200
		game.round_remaining = 0.01
		game.update_game(0.02)
		check(game.over and not game.running and game.round_remaining == 0, "Time expiry did not stop round")
		check(game.round_result == ("Draw" if draw else "Victory"), "Wrong time-up result")
		check(game.overlay_title.text.begins_with("Time up"), "Time-up result not displayed")
	print("ALL_MOVES_CHECKS_" + ("FAIL" if failed else "PASS") + " pose_samples=" + str(samples) + " attacks=18 reference_poses=15 blood=bounded_contact_only countdown=pause_practice_timeout_draw")
	quit(1 if failed else 0)
