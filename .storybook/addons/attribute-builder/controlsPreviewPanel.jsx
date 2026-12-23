import React, { useEffect, useState } from 'react';
import { addons, types, useStorybookApi } from 'storybook/manager-api';
import { CONTROLS_PREVIEW_EVENT } from '../shared/events.js';
import { saveControlsStory } from './controlsPreview.js';

export function ControlsPreviewPanel({ active, renderPanel }) {
  const api = useStorybookApi();
  const storyId = api.getCurrentStoryData()?.id;
  const [, setVersion] = useState(0);

  // Storybook can mutate its index without notifying manager consumers.
  useEffect(() => {
    const channel = addons.getChannel();
    const refresh = (payload) => {
      if (payload?.storyId === storyId) setVersion((version) => version + 1);
    };
    channel.on(CONTROLS_PREVIEW_EVENT, refresh);
    return () => channel.off(CONTROLS_PREVIEW_EVENT, refresh);
  }, [storyId]);

  const panel = renderPanel({ active });
  if (!React.isValidElement(panel)) return panel;
  const controls = panel.props.children;
  if (!React.isValidElement(controls) || typeof controls.props.saveStory !== 'function') return panel;
  return React.cloneElement(panel, undefined, React.cloneElement(controls, {
    saveStory: () => saveControlsStory(api, controls.props.saveStory),
  }));
}

export function registerControlsPreviewPanel() {
  const controls = Object.entries(addons.getElements(types.PANEL))
    .find(([, entry]) => entry.paramKey === 'controls');
  if (!controls) return;
  const [id, entry] = controls;
  if (typeof entry.render !== 'function') {
    console.error('Unable to subscribe Controls to Attribute Builder previews: panel render is unavailable.');
    return;
  }
  addons.add(id, {
    ...entry,
    render: ({ active }) => <ControlsPreviewPanel active={active} renderPanel={entry.render} />,
  });
}
