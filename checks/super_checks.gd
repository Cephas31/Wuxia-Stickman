extends SceneTree
func _initialize(): call_deferred("run")
func setup(g, side = 1, gap = 80):
	g.reset_match()
	g.running = true
	g.practice = false
	g.watch = false
	g.campaign_active = false
	g.selected_mode = 0
	g.fighters[0].x = 1100
	g.fighters[1].x = 1100 + side * gap
	g.fighters[0].face = side
	g.fighters[1].face = - side
	g.fighters[1].think = 100
	g.fighters[1].plan = "approach"
	g.fighters[0].points = 1200
func run():
	var g = load("res://Main.tscn").instantiate()
	root.add_child(g)
	await process_frame
	g.set_physics_process(false)
	g.sound_enabled = false
	g.vibration_enabled = false
	setup(g)
	var p = g.fighters[0]
	for n in [0, 599, 600, 1199, 1200]:
		p.points = n
		assert (g.can_super(p, 1) == (n >= 600))
		assert (g.can_super(p, 2) == (n >= 1200))
	p.points = 600
	g.action(p, "Super1")
	assert (p.milestone_used == 1 and not g.can_super(p, 1) and not g.can_super(p, 2))
	g.cancel_special(p)
	p.cooldown = 0
	p.points = 1200
	g.action(p, "Super2")
	assert (p.milestone_used == 2 and not g.can_super(p, 1))
	g.cancel_special(p)
	p.points = 1800
	assert (g.can_super(p, 1) and g.can_super(p, 2))
	print("SHARED_MILESTONE_PASS")
	for style in range(4):
		g.style_choice = style
		for side in [-1, 1]:
			for kind in ["Special", "Super1", "Super2"]:
				setup(g, side)
				p = g.fighters[0]
				var enemy = g.fighters[1]
				g.action(p, kind)
				for i in range(700):
					g.update_game(1.0 / 60)
					if p.special_stage < 0: break
				var expected = 104 if kind == "Special" else 130 if kind == "Super1" else 176
				var count = 6 if kind == "Special" else 5
				assert (g.special_events.size() == count, "Wrong combo stage count")
				assert (g.hits == count, "Incomplete contact " + kind + " " + str(style) + " " + str(side) + " hits " + str(g.hits))
				assert (absf(350 - enemy.hp - expected) < 3, "Wrong damage")
				print("COMBO_PASS ", kind, " style=", style, " side=", side, " damage=", 350 - enemy.hp)

	setup(g)
	p = g.fighters[0]
	p.points = 0
	var b = g.fighters[1]
	g.action(p, "Punch")
	for i in range(30): g.update_game(1.0 / 60)
	assert (p.points == 15)

	setup(g)
	p = g.fighters[0];b = g.fighters[1]
	g.action(p, "Super1")
	g.apply_contact({"a": b, "b": p, "move": g.MOVES[0], "point": Vector2(1100, 350), "id": 0})
	assert (p.special_stage < 0 and not g.can_super(p, 1))

	for kind in ["Super1", "Super2"]:
		setup(g)
		p = g.fighters[0];b = g.fighters[1]
		g.action(p, kind)
		b.guard = true
		b.parry = 0.1
		g.apply_contact({"a": p, "b": b, "move": g.MOVES[p.attack], "point": Vector2(1160, 350), "id": p.attack})
		assert (p.special_stage < 0 and b.hp == 350 and b.points == 50)

	setup(g, 1, 1000)
	p = g.fighters[0]
	g.action(p, "Super2")
	for i in range(120): g.update_game(1.0 / 60)
	assert (g.special_events.size() == 1 and g.hits == 0 and p.special_stage < 0)
	print("COUNTER_AND_WHIFf_PASS")
	quit()
