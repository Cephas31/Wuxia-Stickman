extends SceneTree
var failed = false
func verify(condition, message):
	if not condition:
		failed = true
		push_error(message)
func _initialize():
	call_deferred("run")
func run():
	var game = load("res://Main.tscn").instantiate()
	root.add_child(game)
	await process_frame
	game.set_physics_process(false)
	game.headless_test = true
	game.running = true
	for mode in ["forward", "backward", "retreat"]:
		for fps in [30, 60, 120]:
			game.reset_match()
			var f = game.fighters[0]
			var b = game.fighters[1]
			f.x = 650
			b.x = 1150
			f.retreat = 10 if mode == "retreat" else 0
			var dir = 1 if mode == "forward" else -1
			var last = {}
			var samples = 0
			var knee_max = 0.0
			for frame in range(fps * 2):
				game.advance(f, dir, 1.0 / fps)
				var g = game.pose(f)
				for pair in [["footA", "ka", 0], ["footB", "kb", 1]]:
					var foot = g[pair[0]]
					for vertex in game.foot_vertices(foot, g.toeA if pair[2] == 0 else g.toeB, f.face):
						verify(vertex.y <= 505.01, "Foot triangle penetrates floor")
					if frame > fps / 3 and not f.motion.swing[pair[2]] and last.has(pair[0]) and not last[pair[0]][1]:
						verify(absf(foot.x - last[pair[0]][0].x) < 0.01, "Support foot slides: " + mode)
						samples += 1
					verify(g.hip.distance_to(g[pair[1]]) < 53.1, "Thigh stretches: " + mode)
					verify(g[pair[1]].distance_to(foot) < 53.1, "Shin stretches: " + mode)
					knee_max = maxf(knee_max, g.hip.distance_to(foot))
					last[pair[0]] = [foot, f.motion.swing[pair[2]]]
				if mode == "retreat":
					verify(g.footA.x > g.footB.x, "Retreat crosses feet")
			verify(samples > 10, "No stance samples")
			verify(knee_max > 98 if mode != "retreat" else knee_max > 85, "Legs never extend: " + mode)
	game.reset_match()
	var f = game.fighters[0]
	var g = game.target_pose(f)
	verify(g.handA.y > g.hip.y - 10 and g.handB.y > g.hip.y - 10, "Stand hands not lowered")
	for id in [0, 1, 7, 10]:
		f.attack = id
		f.attack_t = game.MOVES[id].duration * 0.5
		g = game.target_pose(f)
		var rear = game.MOVES[id].get("rear", false)
		var shoulder = g.sb if rear else g.sa
		var elbow = g.eb if rear else g.ea
		var wrist = g.handB if rear else g.handA
		verify(shoulder.distance_to(wrist) > 77.9, "Straight punch still bent")
		verify(game.segment_distance(elbow, shoulder, wrist) < 0.25, "Elbow not aligned")
	f.attack = -1
	for reaction in ["fall", "ko"]:
		f.reaction = reaction
		for t in [0.4, 0.7, 1.0, 1.3, 1.55]:
			f.reaction_t = t
			g = game.target_pose(f)
			verify(g.head.y + 18 <= 505.1, "Head enters ground")
			for key in ["hip", "chest", "ea", "eb", "ka", "kb", "handA", "handB"]:
				verify(g[key].y <= 500.1, "Body joint enters ground")
	game.reset_match()
	f = game.fighters[0]
	game.stick = Vector2(-1, 0)
	game.action(f, "Dash")
	verify(f.evade == "" and f.dash > 0, "Floor roll remains")
	game.reset_match()
	f = game.fighters[0]
	f.y = 1
	f.vy = -500
	game.advance(f, 1, 0.016)
	verify(f.evade == "" and f.dash == 0, "Landing roll remains")
	print("MOTION_CHECKS_" + ("FAIL" if failed else "PASS") + " support_lock=30_60_120fps limbs=constant straight_punches=4 foot_crossing=none ground=checked rolls=removed")
	quit(1 if failed else 0)
