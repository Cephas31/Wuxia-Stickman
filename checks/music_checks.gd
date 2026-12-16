extends SceneTree
func _initialize():
	call_deferred("run")
func run():
	var g = load("res://Main.tscn").instantiate()
	root.add_child(g)
	await process_frame
	assert (g.music.stream is AudioStreamOggVorbis)
	assert (g.music.stream.loop and g.music.stream.get_length() > 30)
	g.music_enabled = true
	g.music_level = 0.35
	g.start_match()
	await process_frame
	await process_frame
	assert (g.music.playing and not g.music.stream_paused)
	g.pause_game()
	await process_frame
	await process_frame
	assert (g.music.stream_paused)
	g.start_match()
	await process_frame
	await process_frame
	assert ( not g.music.stream_paused)
	g.set_option("Battle music", false)
	await process_frame
	await process_frame
	assert (g.music.stream_paused)
	g.set_option("Battle music", true)
	g.music_level = 0.7
	await process_frame
	await process_frame
	assert ( not g.music.stream_paused and absf(g.music.volume_db - (linear_to_db(0.7) - 14)) < 0.1)
	g.settings_panel.show()
	await process_frame
	print("MUSIC_PASS length=", g.music.stream.get_length(), " settings=", g.settings_panel.get_rect())
	assert (g.settings_panel.get_rect().end.y < 720)
	quit()
