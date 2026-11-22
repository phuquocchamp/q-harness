"""Narrated math-animation explainer template for Manim Community.

Each scene id in script.json maps to a method `scene_<id>` here.
Each method plays its animations; `beat()` then pads with wait() so the
scene lasts exactly as long as its narration in audio/durations.json.

Render:  manim -ql scene.py Explainer   (preview)
         manim -qh scene.py Explainer   (1080p final)
"""
import json
from pathlib import Path

from manim import (BLUE, DOWN, UP, YELLOW, Circle, Create, FadeIn, FadeOut,
                   Scene, Text, Transform, VGroup, Write, config)

DURATIONS = json.loads(Path("audio/durations.json").read_text())
SCENE_ORDER = list(DURATIONS.keys())  # same order as script.json

config.background_color = "#0f0f0f"


class Explainer(Scene):
    def construct(self):
        for sid in SCENE_ORDER:
            start = self.renderer.time
            getattr(self, f"scene_{sid}")()
            self.beat(sid, start)

    def beat(self, sid, start):
        """Pad the scene to its narration length, then clear the screen."""
        used = self.renderer.time - start
        remaining = DURATIONS[sid] - used - 0.5
        if remaining > 0:
            self.wait(remaining)
        elif remaining < -0.1:
            print(f"WARN {sid}: animation is {-remaining:.1f}s longer than audio")
        if self.mobjects:
            self.play(*[FadeOut(m) for m in self.mobjects], run_time=0.5)

    # ---- one method per scene id; rename to match script.json ----

    def scene_01_hook(self):
        q = Text("Why is this fast?", font_size=56, color=YELLOW)
        self.play(Write(q), run_time=1.5)

    def scene_02_idea(self):
        c = Circle(color=BLUE).shift(UP * 0.5)
        label = Text("one idea per scene", font_size=32).next_to(c, DOWN)
        self.play(Create(c), FadeIn(label))
        self.play(Transform(c, VGroup(Circle(radius=0.4, color=BLUE)).shift(UP * 0.5)))
