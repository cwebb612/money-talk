"use client";

import SegmentedControl from "../ui/SegmentedControl";
import { WindowPreset } from "../../lib/utils/monthWindow";

const PRESETS: WindowPreset[] = ["1M", "6M", "YTD", "1Y", "All"];
const OPTIONS = PRESETS.map((value) => ({ value, label: value }));

interface Props {
  value: WindowPreset;
  onChange: (preset: WindowPreset) => void;
}

export default function PresetPicker(props: Props) {
  return <SegmentedControl {...props} ariaLabel="Date range" options={OPTIONS} />;
}
