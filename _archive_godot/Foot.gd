extends RefCounted

static func drop(angle):
	return 5.0 + maxf(-2 * sin(angle), 8 * sin(angle))
static func vertices(position, angle, direction):
	var points = PackedVector2Array()
	for i in range(17):
		var a = TAU * i / 16.0
		var p = Vector2(cos(a) * 5 + (8 if cos(a) >= 0 else -2), sin(a) * 5).rotated(angle)
		points.append(position + Vector2(p.x * direction, p.y))
	return points
