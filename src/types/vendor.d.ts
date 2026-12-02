declare module "imagetracerjs" {
  export interface ImageTracerOptions {
    ltres?: number;
    qtres?: number;
    pathomit?: number;
    rightangleenhance?: boolean;
    colorsampling?: number;
    numberofcolors?: number;
    mincolorratio?: number;
    colorquantcycles?: number;
    layering?: number;
    strokewidth?: number;
    linefilter?: boolean;
    scale?: number;
    roundcoords?: number;
    viewbox?: boolean;
    desc?: boolean;
    blurradius?: number;
    blurdelta?: number;
  }

  const ImageTracer: {
    imagedataToSVG: (imgd: ImageData, options?: ImageTracerOptions | string) => string;
  };
  export default ImageTracer;
}

declare module "svgo/dist/svgo.browser.js" {
  export interface SvgoResult {
    data: string;
  }

  export function optimize(
    input: string,
    config?: {
      multipass?: boolean;
      plugins?: Array<string | { name: string; params?: Record<string, unknown> }>;
    }
  ): SvgoResult;
}
