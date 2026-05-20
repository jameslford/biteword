export enum FontFamily {
  arial = "Arial",
  avenir = "Avenir",
  avenirNext = "Avenir Next",
  cambria = "Cambria",
  courierNew = "Courier New",
  georgia = "Georgia",
  helvetica = "Helvetica",
  inter = "Inter",
  openSans = "Open Sans",
  tahoma = "Tahoma",
  timesNewRoman = "Times New Roman",
  trebuchetMs = "Trebuchet MS",
  verdana = "Verdana",
}

export enum FontSizes {
  xsmall = 8,
  small = 10,
  medium = 12,
  large = 14,
  xlarge = 18,
  xxlarge = 24,
  display = 32,
}

export interface PageLayout {
  width: number;   // px @ 96dpi
  height: number;  // px @ 96dpi
}

/** Page sizes in CSS px at 96dpi (matches what the browser will render). */
export const PAGE_SIZES = {
  A4:     { width: 794,  height: 1123 },
  A5:     { width: 559,  height: 794  },
  Letter: { width: 816,  height: 1056 },
  Legal:  { width: 816,  height: 1344 },
} as const;
