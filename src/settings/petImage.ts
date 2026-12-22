/** "Your own picture": turns PNG files into something a pet can wear. */
import { poseFromFile } from "../pet/poses";
import { setPetImage, type PetImage } from "../shared/bridge";

const HEIGHT = 720;
/** Fainter than this is a leftover from removing a background, not drawing. */
const FAINT = 40;

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The box around the drawing. Rows and columns with only a few stray dots don't count. */
export function drawingBox(alpha: (x: number, y: number) => number, width: number, height: number): Box | null {
  const columns = new Uint32Array(width);
  const rows = new Uint32Array(height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (alpha(x, y) <= FAINT) continue;
      columns[x]++;
      rows[y]++;
    }
  }
  const span = (counts: Uint32Array): [number, number] => {
    const solid = (count: number): boolean => count >= 4;
    return [counts.findIndex(solid), counts.length - 1 - counts.slice().reverse().findIndex(solid)];
  };
  const [left, right] = span(columns);
  const [top, bottom] = span(rows);
  if (left < 0 || top < 0) return null;
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

async function open(file: File): Promise<ImageBitmap> {
  return createImageBitmap(file);
}

function crop(image: ImageBitmap, box: Box, scale: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(box.width * scale));
  canvas.height = Math.max(1, Math.round(box.height * scale));
  const context = canvas.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, box.x, box.y, box.width, box.height, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}

export type PictureProblem = "unreadable" | "background" | "size";

type Alpha = (x: number, y: number) => number;

function alphaOf(image: ImageBitmap): Alpha {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, image.width, image.height);
  return (x, y) => data[(y * image.width + x) * 4 + 3];
}

/**
 * Turns the picked files into a pet. The body is the one called "idle" (or
 * the first that isn't a pose), and the rest line up with it: they all have
 * to be drawn on a canvas of the same size, with the feet in the same place.
 */
export async function readPictures(files: readonly File[]): Promise<PetImage | PictureProblem> {
  const isPupils = (file: File): boolean => /pupil/i.test(file.name);
  const main =
    files.find((file) => poseFromFile(file.name) === "idle") ??
    files.find((file) => !isPupils(file) && !poseFromFile(file.name)) ??
    files[0];
  try {
    const body = await open(main);
    const alpha = alphaOf(body);
    if (alpha(0, 0) > 200 && alpha(body.width - 1, 0) > 200) return "background";
    const box = drawingBox(alpha, body.width, body.height);
    if (!box) return "unreadable";
    const scale = Math.min(1, HEIGHT / box.height);
    const feet = { x: box.x + box.width / 2, y: box.y + box.height };
    const result: Required<PetImage> = { body: crop(body, box, scale), pupils: "", poses: {} };

    for (const file of files) {
      const pose = poseFromFile(file.name);
      if (file === main || (!pose && !isPupils(file))) continue;
      const image = await open(file);
      if (image.width !== body.width || image.height !== body.height) return "size";
      if (!pose) {
        result.pupils = crop(image, box, scale); // The very same box, so they still line up.
        continue;
      }
      const own = drawingBox(alphaOf(image), image.width, image.height);
      if (!own) continue;
      result.poses[pose] = {
        image: crop(image, own, scale),
        x: (feet.x - own.x) / own.width,
        y: (feet.y - own.y) / own.height,
        height: own.height / box.height,
      };
    }
    return result;
  } catch {
    return "unreadable";
  }
}

interface Context {
  pet: () => string;
  has: (id: string) => boolean;
  toast: (text: string) => void;
}

const PROBLEMS: Record<PictureProblem, string> = {
  unreadable: "That file couldn't be opened as a picture 😕",
  background: "That picture has a solid background. Use a PNG with a transparent one.",
  size: "All the pictures need to have the same size.",
};

/** Wires the card up. Returns a function that refreshes its buttons. */
export function setUpPetImage({ pet, has, toast }: Context): () => void {
  const input = document.querySelector<HTMLInputElement>("#pet-image-files")!;
  const remove = document.querySelector<HTMLButtonElement>("#pet-image-remove")!;
  document.querySelector("#pet-image-pick")!.addEventListener("click", () => input.click());

  input.addEventListener("change", async () => {
    const files = [...(input.files ?? [])];
    input.value = "";
    if (files.length === 0) return;
    const result = await readPictures(files);
    if (typeof result === "string") return toast(PROBLEMS[result]);
    try {
      await setPetImage(pet(), result);
      toast("Your pet has a new look! 🎨");
    } catch {
      toast(PROBLEMS.unreadable);
    }
  });
  remove.addEventListener("click", () => void setPetImage(pet(), null).catch(() => toast(PROBLEMS.unreadable)));
  return () => {
    remove.hidden = !has(pet());
  };
}
