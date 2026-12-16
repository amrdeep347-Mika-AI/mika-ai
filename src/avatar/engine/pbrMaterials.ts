import * as THREE from "three";

let cachedBlazerBump: THREE.CanvasTexture | null = null;
let cachedSkinBump: THREE.CanvasTexture | null = null;

function createProceduralTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  repeat: number
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.needsUpdate = true;
  return tex;
}

function getBlazerWeaveBumpTexture(): THREE.CanvasTexture | null {
  if (cachedBlazerBump) return cachedBlazerBump;
  cachedBlazerBump = createProceduralTexture(
    128,
    (ctx, s) => {
      ctx.fillStyle = "#808080";
      ctx.fillRect(0, 0, s, s);
      // Subtle diagonal wool-crepe suiting weave
      for (let y = 0; y < s; y += 2) {
        for (let x = 0; x < s; x += 2) {
          const weave = ((x + y) % 4 === 0 ? 18 : -14) + (((x * 7 + y * 13) % 11) - 5);
          const v = Math.max(0, Math.min(255, 128 + weave));
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }
    },
    14
  );
  return cachedBlazerBump;
}

function getSkinMicroBumpTexture(): THREE.CanvasTexture | null {
  if (cachedSkinBump) return cachedSkinBump;
  cachedSkinBump = createProceduralTexture(
    128,
    (ctx, s) => {
      ctx.fillStyle = "#808080";
      ctx.fillRect(0, 0, s, s);
      let seed = 1337;
      for (let y = 0; y < s; y += 2) {
        for (let x = 0; x < s; x += 2) {
          seed = (seed * 16807) % 2147483647;
          const n = ((seed % 19) - 9) * 1.4;
          const v = Math.max(0, Math.min(255, Math.round(128 + n)));
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }
    },
    18
  );
  return cachedSkinBump;
}

/**
 * Elevates the exported GLB materials into an approachable futuristic EdTech
 * smart-blazer educator with woven fabric texture, warm human skin shading,
 * luminous cyan collar badge, and clear anti-glare optical lenses.
 */
export function enhanceMikaPbrMaterial(mat: THREE.MeshStandardMaterial): void {
  if (mat.userData?.mikaStyled) return;
  mat.userData = { ...mat.userData, mikaStyled: true };

  switch (mat.name) {
    case "Mika_White_Teacher_Coat": {
      // Transform clinical white lab coat -> modern tailored cobalt-indigo smart blazer
      mat.color.set("#1c355e");
      mat.roughness = 0.72;
      mat.metalness = 0.05;
      mat.envMapIntensity = 0.58;
      const weave = getBlazerWeaveBumpTexture();
      if (weave) {
        mat.bumpMap = weave;
        mat.bumpScale = 0.0028;
      }
      mat.needsUpdate = true;
      break;
    }

    case "Mika_Navy_Blouse": {
      // Crisp warm pearl-ivory silk inner shirt for friendly contrast with cobalt blazer
      mat.color.set("#eef4fb");
      mat.roughness = 0.56;
      mat.metalness = 0.02;
      mat.envMapIntensity = 0.48;
      mat.needsUpdate = true;
      break;
    }

    case "Mika_Navy_Trousers": {
      mat.color.set("#0f1b30");
      mat.roughness = 0.78;
      mat.metalness = 0.04;
      mat.envMapIntensity = 0.45;
      mat.needsUpdate = true;
      break;
    }

    case "Mika_Blouse_Button": {
      mat.color.set("#bae6fd");
      mat.metalness = 0.55;
      mat.roughness = 0.22;
      break;
    }

    case "Human.body": {
      // Warm natural skin undertone + subtle simulated subsurface scatter warmth
      mat.color.set("#f7e3d6");
      mat.roughness = 0.54;
      mat.metalness = 0.0;
      mat.envMapIntensity = 0.52;
      mat.emissive.set("#36150e");
      mat.emissiveIntensity = 0.1;
      const skinBump = getSkinMicroBumpTexture();
      if (skinBump) {
        mat.bumpMap = skinBump;
        mat.bumpScale = 0.0009;
      }
      mat.needsUpdate = true;
      break;
    }

    case "Human.high-poly": {
      // Bright natural expressive irises without muddy specular haze
      mat.roughness = 0.12;
      mat.envMapIntensity = 0.85;
      mat.needsUpdate = true;
      break;
    }

    case "Human.m_opticals01": {
      // Clean brushed titanium educator frames without smoky cloudy tint
      mat.color.set("#cbd5e1");
      mat.metalness = 0.84;
      mat.roughness = 0.18;
      mat.envMapIntensity = 0.9;
      mat.needsUpdate = true;
      break;
    }

    case "Human.hair_bun_brown":
    case "Mika_Hair_DarkEspresso": {
      mat.color.set("#3d251b");
      mat.roughness = 0.44;
      mat.metalness = 0.04;
      mat.envMapIntensity = 0.75;
      mat.needsUpdate = true;
      break;
    }

    case "Human.eyebrow002":
    case "Human.eyelashes01": {
      mat.color.set("#2b1912");
      mat.roughness = 0.55;
      mat.needsUpdate = true;
      break;
    }

    case "Mika_Cyan_Core":
    case "Mika_Badge_Accent": {
      mat.emissive.set("#22d3ee");
      mat.emissiveIntensity = 1.35;
      mat.needsUpdate = true;
      break;
    }

    default:
      break;
  }
}
