'use client';

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

interface ModeToggleProps {
  mode: 'place' | 'order' | 'photo';
  onModeChange: (mode: 'place' | 'order' | 'photo') => void;
}

export default function ModeToggle({ mode, onModeChange }: ModeToggleProps) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm text-pool-muted font-mono uppercase tracking-wider">
        Mode
      </h3>
      <ToggleGroup
        type="single"
        value={mode}
        onValueChange={(val) => {
          if (val) onModeChange(val as 'place' | 'order' | 'photo');
        }}
        className="flex w-full"
      >
        <ToggleGroupItem
          value="place"
          className="flex-1 text-xs data-[state=on]:bg-pool-accent data-[state=on]:text-pool-bg"
        >
          Place
        </ToggleGroupItem>
        <ToggleGroupItem
          value="order"
          className="flex-1 text-xs data-[state=on]:bg-pool-accent data-[state=on]:text-pool-bg"
        >
          Order
        </ToggleGroupItem>
        <ToggleGroupItem
          value="photo"
          className="flex-1 text-xs data-[state=on]:bg-pool-accent data-[state=on]:text-pool-bg"
        >
          Photo
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
}
