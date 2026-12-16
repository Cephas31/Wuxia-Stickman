extends SceneTree
func _initialize(): call_deferred("run")
func run():
	var g = load("res://Main.tscn").instantiate()
	root.add_child(g)
	await process_frame
	g.set_physics_process(false)
	g.sound_enabled = false
	for kind in ["Special", "Super1", "Super2"]:
		g.reset_match()
		g.running = true
		g.practice = false
		g.watch = false
		g.fighters[0].x = 600
		g.fighters[1].x = 680
		g.fighters[1].think = 100
		g.fighters[1].plan = "approach"
		g.fighters[0].points = 1200
		g.action(g.fighters[0], kind)
		var n = 0
		var last_hp = 350.0
		for i in range(600):
			g.update_game(1.0 / 60)
			if g.fighters[1].hp < last_hp:
				print(kind, " hit stage ", g.fighters[0].special_stage, " dmg=", last_hp - g.fighters[1].hp, " x=", g.fighters[0].x, " target=", g.fighters[1].x, " y=", g.fighters[0].y, " targetY=", g.fighters[1].y)
				last_hp = g.fighters[1].hp
			if g.fighters[0].special_stage < 0: break
			n = i
		print(kind, " stages=", g.special_events, " contacts=", g.hits, " dmg=", 350 - g.fighters[1].hp, " frames=", n)
	quit()
