extends RefCounted

const FLOOR = 505.0
static func limb(a, b, length, side):
	var delta = b - a
	var distance = clampf(delta.length(), 0.001, length * 2 - 0.001)
	var axis = delta.normalized()
	return [a + axis * distance * 0.5 + Vector2( - axis.y, axis.x) * sqrt(maxf(0, length * length - distance * distance * 0.25)) * side, a + axis * distance]

static func new_motion(f):
	return {"state": "stand", "cycle": 0.0, "direction": 0.0, "face": f.face, "idle": 0.0, "blend": 0.0, "feet": [Vector2(f.x + f.face * 16, FLOOR - 5), Vector2(f.x - f.face * 16, FLOOR - 5)], "start": [Vector2.ZERO, Vector2.ZERO], "end": [Vector2.ZERO, Vector2.ZERO], "swing": [false, false], "angles": [0.0, 0.0]}

static func locomotion(f):
	return f.y <= 0 and f.land <= 0 and f.attack < 0 and f.reaction == "" and f.dash <= 0 and f.evade == ""

static func advance(f, other, dx, dt, running):
	if f.motion.is_empty():
		f.motion = new_motion(f)
	var m = f.motion
	if not locomotion(f):
		m.state = "action"
		m.idle = 0.0
		return
	var moving = absf(f.vx) > 12 and absf(dx) > 0.001
	var backward = f.vx * f.face < 0
	var guarded = f.guard or f.retreat > 0 or absf(f.x - other.x) < 180
	var state = "retreat" if moving and backward and guarded else "backward" if moving and backward else "forward" if moving else "guard" if guarded and running else "rest" if running else "stand"
	if not moving:
		m.idle += dt
		if not guarded and m.idle > 2.0:
			state = "stand"
	else:
		m.idle = 0.0
	if state != m.state or m.face != f.face:

		m.state = state
		m.face = f.face
		m.cycle = 0.0
		m.blend = 0.0
		var width = 40.0 if state == "guard" else 28.0 if state == "retreat" else 12.0 if state == "stand" else 16.0
		m.feet = [Vector2(f.x + f.face * width, FLOOR - 5), Vector2(f.x - f.face * width, FLOOR - 5)]
		m.swing = [false, false]
	m.blend = minf(1, m.blend + dt * 8)
	if not moving:
		m.angles = [0.0, 0.0]
		return
	var cycle_length = 72.0 if state == "retreat" else 88.0 if backward else 128.0
	m.cycle += absf(dx) / cycle_length
	m.direction = signf(f.vx)
	for i in range(2):

		var offset = 0.5 if i == 0 else 0.0
		var phase = fmod(m.cycle + offset, 1.0)
		var swing = phase < 0.48 if state == "retreat" else phase >= 0.6
		var t = phase / 0.48 if state == "retreat" else (phase - 0.6) / 0.4
		if swing:
			if not m.swing[i]:
				m.start[i] = m.feet[i]
				var ahead = (28.0 if i == 0 else -28.0) * f.face if state == "retreat" else m.direction * cycle_length * 0.3
				var remaining = cycle_length * (0.48 if state == "retreat" else 0.4)
				m.end[i] = Vector2(f.x + m.direction * remaining + ahead, FLOOR - 5)
			m.swing[i] = true
			m.feet[i] = m.start[i].lerp(m.end[i], smoothstep(0, 1, t))
			m.feet[i].y -= sin(PI * t) * (11.0 if state == "retreat" else 24.0 if backward else 30.0)
			m.angles[i] = ( - 0.2 if backward else 0.24) * sin(PI * t)
		else:
			if m.swing[i]:
				m.feet[i] = m.end[i]
				m.swing[i] = false

			m.feet[i].y = FLOOR - 5
			m.angles[i] = 0.0

static func pose(f, phase):
	if f.motion.get("state", "") == "guard":
		return ready_pose(f, phase)
	var m = f.motion if not f.motion.is_empty() else new_motion(f)
	var state = m.state
	var moving = state in ["forward", "backward", "retreat"]
	var guard = state in ["guard", "retreat"] or f.guard
	var bob = sin(m.cycle * TAU * 2) * 2.0 if moving else sin(phase * 2.3) * 0.65
	var height = 88.0 if guard else 100.0 if state == "backward" else 110.0 if state == "stand" else 106.0 if state == "rest" else 97.0

	for foot in m.feet:
		if foot.y >= FLOOR - 5.1:
			var horizontal = minf(absf(foot.x - f.x), 100.0)
			height = minf(height, sqrt(105.8 * 105.8 - horizontal * horizontal) + 5)
	var hip = Vector2(f.x, FLOOR - height + bob)
	for foot in m.feet:
		var horizontal = minf(absf(foot.x - f.x), 105.7)
		hip.y = maxf(hip.y, foot.y - sqrt(105.8 * 105.8 - horizontal * horizontal))
	var lean = (4.0 if state == "forward" else -2.0 if state == "backward" else -9.0 if state == "retreat" else sin(phase * 0.7) * 1.2 if state == "rest" else 0.0) * f.face
	var chest = hip + Vector2(lean, -58)
	var head = chest + Vector2(lean * 0.22, -25)
	var sa = chest + Vector2(f.face * 4, 0)
	var sb = chest + Vector2( - f.face * 4, 3)
	var hand_a = sa + Vector2(f.face * 7, 72)
	var hand_b = sb + Vector2( - f.face * 7, 71)
	if state == "stand":
		hand_a = sa + Vector2(f.face * 5, 75.7)
		hand_b = sb + Vector2( - f.face * 5, 75.7)
	if moving:
		var swing = sin(m.cycle * TAU) * 24
		hand_a.x -= swing * f.face
		hand_b.x += swing * f.face
		hand_a.y -= absf(swing) * 0.25
		hand_b.y -= absf(swing) * 0.25
	if guard:
		hand_a = chest + Vector2(f.face * 38, -18)
		hand_b = chest + Vector2(f.face * 9, -5)
	var arms = [limb(sa, hand_a, 38, f.face), limb(sb, hand_b, 38, f.face)]
	var legs = [limb(hip, m.feet[0], 53, - f.face), limb(hip, m.feet[1], 53, - f.face)]

	return {"hip": hip, "chest": chest, "head": head, "sa": sa, "sb": sb, "ea": arms[0][0], "eb": arms[1][0], "handA": arms[0][1], "handB": arms[1][1], "ka": legs[0][0], "kb": legs[1][0], "footA": m.feet[0], "footB": m.feet[1], "toeA": m.angles[0], "toeB": m.angles[1], "extension": 0.0}

static func ground_pose(f, base):
	var t = f.reaction_t
	var local = {"hip": Vector2(0, -16), "chest": Vector2(-55, -20), "head": Vector2(-80, -19), "sa": Vector2(-50, -21), "sb": Vector2(-56, -18), "ea": Vector2(-45, -10), "eb": Vector2(-69, -8), "handA": Vector2(-16, -8), "handB": Vector2(-94, -8), "ka": Vector2(32, -43), "kb": Vector2(38, -13), "footA": Vector2(63, -5), "footB": Vector2(78, -5)}
	var down = base.duplicate()
	for key in local:
		down[key] = Vector2(f.x + local[key].x * f.face, FLOOR + local[key].y)
	down.toeA = 0.0
	down.toeB = 0.0
	down.extension = 0.0
	var settle = smoothstep(0, 0.3, t)
	for key in local:
		down[key] = base[key].lerp(down[key], settle)
	if f.reaction == "ko":
		return fit_ground_limbs(down, f.face)

	if t > 0.78:
		var kneel = {"hip": Vector2(0, -48), "chest": Vector2(9, -99), "head": Vector2(21, -121), "sa": Vector2(13, -99), "sb": Vector2(5, -96), "ea": Vector2(23, -51), "eb": Vector2(-4, -54), "handA": Vector2(30, -7), "handB": Vector2(-10, -10), "ka": Vector2(32, -50), "kb": Vector2(-22, -9), "footA": Vector2(46, -5), "footB": Vector2(-50, -5)}
		var rise = smoothstep(0.78, 1.12, t)
		for key in kneel:
			var point = Vector2(f.x + kneel[key].x * f.face, FLOOR + kneel[key].y)
			down[key] = down[key].lerp(point, rise)
		if t > 1.12:
			var stand = f.duplicate()
			stand.guard = true
			stand.motion = new_motion(stand)
			stand.motion.state = "guard"
			var upright = pose(stand, 0)
			for key in local:
				down[key] = down[key].lerp(upright[key], smoothstep(1.12, 1.55, t))
	return fit_ground_limbs(down, f.face)

static func fit_ground_limbs(g, face):

	for spec in [["sa", "ea", "handA", 39], ["sb", "eb", "handB", 39], ["hip", "ka", "footA", 53], ["hip", "kb", "footB", 53]]:
		var start = g[spec[0]]
		var end = g[spec[2]]
		var first = limb(start, end, spec[3], 1)
		var second = limb(start, end, spec[3], -1)
		var best = first if first[0].y <= FLOOR - 7 and (second[0].y > FLOOR - 7 or first[0].distance_to(g[spec[1]]) < second[0].distance_to(g[spec[1]])) else second
		g[spec[1]] = best[0]
		g[spec[2]] = best[1]
	return g

static func recoil_pose(f, phase):
	var actor = f.duplicate()
	actor.guard = true
	actor.motion = new_motion(actor)
	actor.motion.state = "guard"
	actor.motion.feet = [Vector2(f.x + f.face * 28, FLOOR - 5), Vector2(f.x - f.face * 28, FLOOR - 5)]
	var g = pose(actor, phase)
	var t = f.reaction_t
	var amount = smoothstep(0, 0.065, t) * exp( - maxf(0, t - 0.065) * 5.5)
	var follow = smoothstep(0.025, 0.12, t) * exp( - maxf(0, t - 0.12) * 5.0)
	var body = f.reaction == "body"
	g.hip += Vector2( - f.face * 5 * follow, 6 * follow)
	g.chest += Vector2(f.face * (24 if body else -19) * amount, 12 * amount if body else 3 * follow)
	g.head += Vector2(f.face * (32 if body else -30) * amount, 15 * amount if body else 0)
	g.sa = g.chest + Vector2(f.face * 4, 0)
	g.sb = g.chest + Vector2( - f.face * 4, 3)
	g.handA = g.chest + Vector2(f.face * (18 if body else 25), 8 if body else -20)
	g.handB = g.chest + Vector2(f.face * 8, 20 if body else 0)
	g.footB.x -= f.face * 12 * follow
	for pair in [["sa", "ea", "handA"], ["sb", "eb", "handB"]]:
		var arm = limb(g[pair[0]], g[pair[2]], 38, f.face)
		g[pair[1]] = arm[0]
		g[pair[2]] = arm[1]
	g.ka = limb(g.hip, g.footA, 53, - f.face)[0]
	g.kb = limb(g.hip, g.footB, 53, - f.face)[0]
	return g

static func ready_pose(f, phase):

	var bob = sin(phase * 2.3) * 0.5
	var hip = Vector2(0, -67 + bob)
	var chest = hip + Vector2(0, -58)
	var head = chest + Vector2(-2, -25)
	var sa = chest + Vector2(10, 0)
	var sb = chest + Vector2(-10, 0)
	var aa = limb(sa, chest + Vector2(61, 5), 39, 1)
	var ab = limb(sb, chest + Vector2(-25, -12), 39, -1)
	var la = limb(hip, Vector2(75, -5), 53, -1)
	var lb = limb(hip, Vector2(-75, -5), 53, 1)
	var g = {"hip": hip, "chest": chest, "head": head, "sa": sa, "sb": sb, "ea": aa[0], "eb": ab[0], "handA": aa[1], "handB": ab[1], "ka": la[0], "kb": lb[0], "footA": la[1], "footB": lb[1]}
	for key in g: g[key] = Vector2(f.x + g[key].x * f.face, FLOOR + g[key].y)
	g.toeA = 0.0
	g.toeB = 0.0
	g.extension = 0.0
	return g
