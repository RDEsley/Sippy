/**
 * The user's own pictures worn by a pet instead of its drawn body. The pet
 * keeps its behaviour, its voice and its level; only the looks change.
 */
import { Container, Sprite, Texture } from "pixi.js";

import type { PetImage } from "../shared/bridge";
import { randomBetween } from "../shared/math";
import type { Character } from "./characters";
import { Face, type Expression } from "./Face";
import { choosePose, POSES, type Action, type Pose } from "./poses";
import { VisorFace } from "./VisorFace";
import { XaksFace } from "./XaksFace";

interface Look {
  body: Texture;
  pupils: Texture | null;
  poses: Map<Pose, { texture: Texture; x: number; y: number; height: number }>;
}

const BLINK_MS = 140;

const looks = new Map<string, Look>();

/** How far drawn pupils roll towards the cursor, as a share of the pet's height. */
const PUPIL_REACH = { x: 0.0035, y: 0.0025 };

async function texture(url: string): Promise<Texture> {
  const image = new Image();
  image.src = url;
  await image.decode();
  // Pictures are much bigger than the pet: mipmaps keep them crisp when small.
  return Texture.from({ resource: image, autoGenerateMipmaps: true }, true);
}

/** Swaps in a new set of pictures. A broken one is skipped: that pet looks like itself. */
export async function loadPetImages(images: Record<string, PetImage>): Promise<void> {
  const next = new Map<string, Look>();
  for (const [id, image] of Object.entries(images)) {
    try {
      const pupils = image.pupils ? await texture(image.pupils) : null;
      const poses: Look["poses"] = new Map();
      for (const pose of POSES) {
        const picture = pose === "idle" ? undefined : image.poses?.[pose];
        if (picture) poses.set(pose, { ...picture, texture: await texture(picture.image) });
      }
      next.set(id, { body: await texture(image.body), pupils, poses });
    } catch (error) {
      console.error(`Could not load the picture for ${id}:`, error);
    }
  }
  looks.clear();
  for (const [id, look] of next) looks.set(id, look);
}

export const hasPetImage = (id: string): boolean => looks.has(id);

function sprite(source: Texture, height: number): Sprite {
  const view = new Sprite(source);
  view.anchor.set(0.5, 1);
  view.scale.set(height / source.height);
  return view;
}

/**
 * A picture has its own face, so nothing is drawn over it. It changes to the
 * pose that fits what the pet does and feels; drawn pupils follow the cursor.
 */
class PictureFace extends Face {
  private readonly pupils: Sprite | null;
  private readonly poses = new Map<Pose, Sprite>();
  private pose: Pose = "idle";
  private action: Action | null = null;
  private direction = 1;
  private gaze = { x: 0, y: 0 };
  private clockMs = 0;
  private blinkInMs = randomBetween(2000, 5000);

  constructor(
    private readonly character: Character,
    look: Look,
  ) {
    super(character.face);
    for (const part of this.children) part.renderable = false;
    this.poses.set("idle", sprite(look.body, character.height));
    for (const [pose, { texture, x, y, height }] of look.poses) {
      const view = sprite(texture, character.height * height);
      view.anchor.set(x, y);
      view.visible = false;
      this.poses.set(pose, view);
    }
    this.pupils = look.pupils && sprite(look.pupils, character.height);
    this.addChild(...this.poses.values());
    if (this.pupils) this.addChild(this.pupils);
  }

  override show(expression: Expression): void {
    super.show(expression);
    this.refresh();
  }

  override setAction(action: Action | null, direction: number): void {
    this.action = action;
    if (direction !== 0) this.direction = Math.sign(direction);
  }

  override look(x: number, y: number): void {
    super.look(x, y);
    this.gaze = { x, y };
    const { height } = this.character;
    this.pupils?.position.set(x * PUPIL_REACH.x * height, y * PUPIL_REACH.y * height);
  }

  override update(deltaMs: number): void {
    super.update(deltaMs);
    this.clockMs += deltaMs;
    this.blinkInMs -= deltaMs;
    if (this.blinkInMs < -BLINK_MS) this.blinkInMs = randomBetween(2500, 6000);
    this.refresh();
  }

  private refresh(): void {
    const pose = choosePose(
      {
        action: this.action,
        expression: this.expression,
        look: this.gaze,
        clockMs: this.clockMs,
        blinking: this.blinkInMs < 0,
      },
      (name) => this.poses.has(name),
    );
    const view = this.poses.get(pose)!;
    // Moving poses are drawn facing right.
    const mirrored = (this.action === "walk" || this.action === "drag") && pose !== "idle" && this.direction < 0;
    view.scale.x = Math.abs(view.scale.x) * (mirrored ? -1 : 1);
    if (pose === this.pose) return;
    this.poses.get(this.pose)!.visible = false;
    view.visible = true;
    if (this.pupils) this.pupils.visible = pose === "idle";
    this.pose = pose;
  }
}

/** The pet's body. A picture lives in the face instead, which knows its poses. */
export function bodyOf(character: Character): Container {
  return looks.has(character.id) ? new Container() : character.drawBody();
}

export function faceOf(character: Character): Face {
  const look = looks.get(character.id);
  if (look) return new PictureFace(character, look);
  if (character.face.captain) return new XaksFace(character.face);
  return character.face.visor ? new VisorFace(character.face) : new Face(character.face);
}
