shader_type canvas_item;
render_mode unshaded;
void fragment() {
    vec4 original = texture(TEXTURE, UV);
    float lum = dot(original.rgb, vec3(0.2126,0.7152,0.0722));
    vec3 muted = mix(vec3(lum), original.rgb, 0.34);
    // Keep the middle of the arena airy and comparatively quiet.
    float center = 1.0 - smoothstep(0.25, 0.50, abs(SCREEN_UV.x - 0.5));
    float ground = smoothstep(0.65,0.78,SCREEN_UV.y);
    float veil = mix(0.22 + center * 0.42, 0.36, ground);
    vec3 ivory = vec3(0.965,0.957,0.927);
    vec3 graded = mix(muted, ivory, veil);
    COLOR = vec4(graded, original.a);
}
