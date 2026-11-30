// Dev-only mashup fixtures. The client may load this module only when
// import.meta.env.DEV is true. Production builds must not include it.
export const DEV_BOX_ON_FIRE_LAYERS = Object.freeze([
  { id: 'pof-dev-box-layer-anchor', text: 'a squeaky rubber duck', devOnly: true },
  { id: 'pof-dev-box-library', text: 'a library stamp', devOnly: true },
  { id: 'pof-dev-box-power', text: 'a power cut', devOnly: true },
  { id: 'pof-dev-box-kettle', text: 'confetti in the kettle', devOnly: true },
  { id: 'pof-dev-box-umbrella', text: 'an inside-out umbrella', devOnly: true },
  { id: 'pof-dev-box-train', text: 'a train that skipped our stop', devOnly: true },
]);
