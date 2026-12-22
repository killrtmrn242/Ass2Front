export default function Methodology() {
  return (
    <div className="page methodology panel">
      <h2>Methodology</h2>
      <p>
        This dashboard is the frontend of the dissertation project <i>“Development of methods for spatio-temporal analysis of
        satellite data for variable-rate nitrogen fertilisation”</i>. It processes a season of Sentinel-2 L2A observations for
        every 20 × 20 m cell of a winter-wheat field and turns them into a variable-rate N prescription.
      </p>
      <ol>
        <li><b>Temporal reconstruction.</b> Cloud/shadow-masked observations (SCL) are gap-filled by linear interpolation and smoothed
          with a Savitzky–Golay filter (window 5, order 2). Phenology metrics: peak NDVI and its date, seasonal NDVI integral, NDRE trend.</li>
        <li><b>Management zones.</b> k-means (k-means++ initialisation) on standardised temporal features and elevation; zones are ranked by mean peak NDVI.</li>
        <li><b>Spatial filtering.</b> A 3 × 3 focal mean of the red-edge index (NDRE) at the selected acquisition removes pixel noise.</li>
        <li><b>Nitrogen model.</b> Sufficiency index SI = NDRE<sub>cell</sub> / NDRE<sub>ref</sub> with a virtual N-rich reference
          (high field percentile) and the Holland &amp; Schepers (2010) rate N = N<sub>opt</sub>·√((1 − SI)/ΔSI).</li>
      </ol>
      <p className="note">Data are synthetic but physically plausible (double-logistic phenology, red-edge N response, cloud events) and generated with a fixed seed for reproducible benchmarks.</p>
    </div>
  );
}
