extends RefCounted

const Foot = preload("res://Foot.gd")
const Motion = preload("res://Motion.gd")
const FLOOR = 505.0
static func frame(hip = Vector2(0, -87), lean = 0.0, fa = Vector2(33, -5), fb = Vector2(-36, -5), ha = Vector2(31, -17), hb = Vector2(11, -6), ta = 0.0, tb = 0.0):
	return {"hip": hip, "lean": lean, "footA": fa, "footB": fb, "handA": ha, "handB": hb, "toeA": ta, "toeB": tb, "turn": 0.0, "straight": false, "rear": false, "knee": false, "sweep": false, "tuck": false, "leg_side": -1.0}

static func mix(a, b, t):
	var result = {}
	for key in a:
		if a[key] is Vector2: result[key] = a[key].lerp(b[key], t)
		elif a[key] is bool: result[key] = b[key] if t > 0.5 else a[key]
		else: result[key] = lerpf(a[key], b[key], t)
	return result

static func attack_frames(id, special_stage = -1):
	var ready = frame()
	var chamber = ready.duplicate()
	var impact = ready.duplicate()
	match id:
		0, 1, 7, 10:
			chamber.hip = Vector2(-5, -90 if id != 10 else -76)
			chamber.lean = -7
			chamber.handA = Vector2(7, -14)
			chamber.handB = Vector2(-7, 0)
			impact.hip = Vector2(6, -87 if id != 10 else -65)
			impact.lean = 12 if id != 10 else 21
			impact.turn = 9 if id == 1 else 4
			impact.handA = Vector2(78, -16 if id != 10 else 6)
			impact.handB = Vector2(14, -17)
			impact.footB = Vector2(-36, -9)
			impact.toeB = 0.22
			impact.straight = true
			if id == 1:
				impact.rear = true
				impact.handB = Vector2(78, -10)
				impact.handA = Vector2(19, -23)
				chamber.handB = Vector2(-12, -8)

		2:
			chamber.hip = Vector2(-7, -91)
			chamber.lean = -12
			chamber.handA = Vector2(-26, 4)
			chamber.handB = Vector2(20, -23)
			impact.hip = Vector2(5, -84)
			impact.lean = 16
			impact.turn = 12
			impact.handA = Vector2(69, -6)
			impact.handB = Vector2(16, -23)
			impact.toeB = 0.3
		6:
			chamber.hip = Vector2(-5, -65)
			chamber.lean = 22
			chamber.handA = Vector2(16, 31)
			impact.hip = Vector2(5, -99)
			impact.lean = -8
			impact.handA = Vector2(64, -40)
			impact.handB = Vector2(19, -16)
			impact.footB = Vector2(-29, -10)
			impact.toeB = 0.28
		3, 4, 5:
			chamber.hip = Vector2(-5, -99)
			chamber.lean = -9
			chamber.footA = Vector2(34, -96)
			chamber.footB = Vector2(-14, -5)
			chamber.handA = Vector2(25, -18)
			impact.hip = Vector2(-4, -106)
			impact.lean = -19 if id == 3 else -30
			impact.footA = Vector2(101, -99 if id == 3 else -123 if id == 4 else -108)
			impact.footB = Vector2(-15, -5)
			impact.handA = Vector2(-19, 4)
			impact.handB = Vector2(29, -22)
			impact.toeA = - 0.08 if id == 3 else - 0.28
			impact.toeB = - 0.12
			if id == 4:
				chamber.footA = Vector2(28, -114)
				impact.turn = 16
				impact.rear = true
				impact.footB = impact.footA
				impact.footA = Vector2(-15, -5)
				impact.toeB = - 0.28
				impact.toeA = - 0.12
		8:
			chamber.hip = Vector2(-12, -55)
			chamber.lean = -5
			chamber.footA = Vector2(16, -17)
			chamber.footB = Vector2(-40, -5)
			impact.hip = Vector2(-16, -32)
			impact.lean = -22
			impact.footA = Vector2(83, -5)
			impact.footB = Vector2(-25, -5)
			impact.handA = Vector2(-28, 73)
			impact.handB = Vector2(45, -5)
			impact.toeA = 0
			impact.leg_side = 1.0
		9:
			ready = frame(Vector2(0, -76), -8, Vector2(29, -40), Vector2(-27, -27))
			chamber = frame(Vector2(-4, -64), -20, Vector2(29, -88), Vector2(-34, -48), Vector2(30, -20), Vector2(-15, 12))
			impact = frame(Vector2(0, -59), -43, Vector2(105, -67), Vector2(-30, -50), Vector2(37, -12), Vector2(-58, 18), - 0.08, 0.55)
			impact.tuck = true
		13:
			ready = frame(Vector2(0, -76), -8, Vector2(25, -35), Vector2(-32, -30))
			chamber = frame(Vector2(-6, -65), -28, Vector2(38, -85), Vector2(-38, -48), Vector2(24, -20), Vector2(-30, 12))
			impact = frame(Vector2(0, -65), -68, Vector2(105, -67), Vector2(-35, -53), Vector2(46, -15), Vector2(-59, 5), - 0.05, 0.5)
			impact.tuck = true
		14:
			chamber = frame(Vector2(-5, -89), -18, Vector2(26, -5), Vector2(-36, -5), Vector2(-8, -27), Vector2(13, -18))
			impact = frame(Vector2(10, -84), 25, Vector2(40, -5), Vector2(-36, -5), Vector2(30, -27), Vector2(3, -15))
			impact.turn = 14
		15:
			chamber = frame(Vector2(-9, -81), -15, Vector2(33, -5), Vector2(-36, -5), Vector2(-3, 12), Vector2(-10, 16))
			impact = frame(Vector2(12, -85), 25, Vector2(43, -5), Vector2(-36, -8), Vector2(78, -12), Vector2(66, 3))
			impact.straight = true
			impact.turn = 5
		16:
			ready = frame(Vector2(0, -77), -8, Vector2(20, -32), Vector2(-28, -20))
			chamber = frame(Vector2(0, -68), 25, Vector2(26, -105), Vector2(-25, -44), Vector2(-42, -12), Vector2(28, 8))
			impact = frame(Vector2(4, -60), -39, Vector2(104, -85), Vector2(-30, -45), Vector2(-37, 14), Vector2(25, -28), - 0.15, 0.4)
			impact.tuck = true
		17:
			ready = frame(Vector2(0, -70), -8, Vector2(20, -47), Vector2(-22, -40))
			chamber = frame(Vector2(0, -70), -23, Vector2(34, -168), Vector2(-36, -47), Vector2(-32, 16), Vector2(23, -28))
			impact = frame(Vector2(8, -65), 35, Vector2(62, 17), Vector2(-35, -44), Vector2(-38, 4), Vector2(25, -25), 0.75, 0.3)
			impact.tuck = true
		12:
			chamber = frame(Vector2(-4, -101), -13, Vector2(29, -116), Vector2(-15, -5), Vector2(26, -22), Vector2(14, -11))
			impact = frame(Vector2(-4, -107), -38, Vector2(64, -188), Vector2(-17, -5), Vector2(-45, 17), Vector2(31, -24), - 0.66, - 0.16)
		11:
			ready = frame(Vector2(0, -82), 0, Vector2(26, -49), Vector2(-24, -5))
			chamber = frame(Vector2(-4, -77), 8, Vector2(27, -84), Vector2(-25, 8))
			impact = frame(Vector2(12, -77), 10, Vector2(6, -68), Vector2(-16, 27), Vector2(-18, 2), Vector2(30, -26), 0.55, 0.6)
			impact.knee = true
	return [ready, chamber, impact]

static func constrain_foot(point, angle, height):
	return Vector2(point.x, minf(point.y, height - Foot.drop(angle)))

static func solve(f, data, extension):
	var hip = data.hip
	var angle = deg_to_rad(data.lean)
	var chest = hip + Vector2(sin(angle) * 58, - cos(angle) * 58)
	var head = chest + Vector2(sin(angle) * 25, - cos(angle) * 25)
	var sa = chest + Vector2(4 + data.turn, 0)
	var sb = chest + Vector2(-4 - data.turn, 3)
	var ha = chest + data.handA
	var hb = chest + data.handB
	if data.straight:
		if data.rear: hb = sb + (hb - sb).normalized() * 77.999
		else: ha = sa + (ha - sa).normalized() * 77.999
	var arm_a = Motion.limb(sa, ha, 39, 1 if data.handA.x >= 4 + data.turn else -1)
	var arm_b = Motion.limb(sb, hb, 39, 1 if data.handB.x >= -4 - data.turn else -1)
	var fa = constrain_foot(data.footA, data.toeA, f.y)
	var fb = constrain_foot(data.footB, data.toeB, f.y)
	var leg_a = Motion.limb(hip, fa, 53, -1)
	var leg_b = Motion.limb(hip, fb, 53, data.leg_side)
	if data.sweep:
		leg_b[0] = hip + Vector2(-43, -31).normalized() * 53
		leg_b[1] = leg_b[0] + Vector2(11, 52).normalized() * 53
	if data.tuck:
		leg_b[0] = hip + Vector2(-44, 29).normalized() * 53
		leg_b[1] = leg_b[0] + Vector2(53, -3).normalized() * 53
	if data.knee:

		leg_a[0] = hip + Vector2(51, -14.4).normalized() * 53
		leg_a[1] = leg_a[0] + Vector2(-37, 38).normalized() * 53
	var points = {"hip": hip, "chest": chest, "head": head, "sa": sa, "sb": sb, "ea": arm_a[0], "eb": arm_b[0], "handA": arm_a[1], "handB": arm_b[1], "ka": leg_a[0], "kb": leg_b[0], "footA": leg_a[1], "footB": leg_b[1]}
	for key in points: points[key] = Vector2(f.x + points[key].x * f.face, FLOOR - f.y + points[key].y)
	points.toeA = data.toeA
	points.toeB = data.toeB
	points.extension = extension

	for pair in [["footA", data.toeA], ["footB", data.toeB]]:
		var relative = points[pair[0]] - Vector2(f.x, FLOOR - f.y)
		relative = constrain_foot(relative, pair[1], f.y)
		points[pair[0]] = Vector2(f.x, FLOOR - f.y) + relative
	return points

static func attack(f, duration):
	var keys = attack_frames(f.attack, f.special_stage)
	var t = clampf(f.attack_t / duration, 0, 1)
	var data
	if t < 0.23: data = mix(keys[0], keys[1], smoothstep(0, 0.23, t))
	elif t < 0.48: data = mix(keys[1], keys[2], smoothstep(0.23, 0.48, t))
	elif t < 0.62: data = keys[2]
	elif t < 0.82: data = mix(keys[2], keys[1], smoothstep(0.62, 0.82, t))
	else: data = mix(keys[1], keys[0], smoothstep(0.82, 1.0, t))

	var extension = smoothstep(0.23, 0.48, t) * (1 - smoothstep(0.62, 0.87, t))
	data.rear = keys[2].rear
	data.straight = keys[2].straight
	data.knee = keys[2].knee
	data.tuck = keys[2].tuck
	data.sweep = keys[2].sweep
	var result = solve(f, data, extension)
	if (keys[2].straight or keys[2].knee or keys[2].tuck or keys[2].sweep) and extension < 0.999:
		var relaxed = data.duplicate()
		relaxed.straight = false
		relaxed.knee = false
		relaxed.tuck = false
		relaxed.sweep = false
		var loose = solve(f, relaxed, extension)
		for key in ["ea", "eb", "handA", "handB", "ka", "footA", "kb", "footB"]:
			result[key] = loose[key].lerp(result[key], extension)
	if f.attack == 16 and t < 0.3:
		var spin = cos(TAU * smoothstep(0, 0.3, t))
		for key in result:
			if result[key] is Vector2:
				result[key].x = f.x + (result[key].x - f.x) * spin
	return result

static func dash(f):
	var backward = f.dash_dir * f.face < 0
	var data = frame(Vector2(-8 if backward else 4, -76), -14 if backward else 48, Vector2(35, -5), Vector2(-56, -12), Vector2(33, -17), Vector2(-31, 16))
	if backward:
		data.handA = Vector2(29, -21)
		data.handB = Vector2(11, -5)
	var progress = clampf(1 - f.dash / maxf(0.01, f.get("dash_total", 0.18)), 0, 1)
	var weight = smoothstep(0, 0.2, progress) * (1 - smoothstep(0.76, 1, progress))
	return solve(f, mix(frame(), data, weight), 0)

static func landing(f):
	var weight = clampf(f.land / 0.2, 0, 1)
	var ready = frame()
	var crouch = frame(Vector2(0, -53), 24, Vector2(43, -5), Vector2(-43, -5), Vector2(22, -10), Vector2(-19, 9))
	crouch.leg_side = 1.0
	return solve(f, mix(ready, crouch, smoothstep(0, 1, weight)), 0)

static func airborne(f):
	var data = frame(Vector2(0, -87), -5, Vector2(30, -39), Vector2(-28, -28), Vector2(29, -20), Vector2(6, -4), 0.3, 0.5)
	if f.reaction in ["launch", "ko", "head", "twist", "body", "stagger"] and f.stun > 0:
		var t = smoothstep(0, 0.12, f.reaction_t)
		var recoil = frame(Vector2(-6, -68), -46, Vector2(50, -18), Vector2(-38, -12), Vector2(-45, 16), Vector2(25, -35), 0.35, - 0.35)
		data = mix(data, recoil, t)
	var g = solve(f, data, 0)
	if f.evade == "backflip":
		var pivot = g.hip
		var progress = smoothstep(0, 0.65, f.evade_t)
		for key in g:
			if g[key] is Vector2: g[key] = pivot + (g[key] - pivot).rotated( - f.face * TAU * progress)
	return g
