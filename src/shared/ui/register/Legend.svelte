<!-- Color key for the sign, exponent and fraction fields. -->
<ul class="legend" aria-label="Bit field colors">
  <li><span class="swatch sign"></span>sign</li>
  <li><span class="swatch exp"></span>exponent</li>
  <li><span class="swatch frac"></span>fraction</li>
</ul>

<style>
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 12px;
  color: var(--color-muted);
}
li {
  display: flex;
  align-items: center;
  gap: 6px;
}
.swatch {
  width: 12px;
  height: 12px;
  border-radius: 3px;
  border: 1px solid var(--color-ink);
}
.sign {
  background: var(--color-sign-fill);
}
.exp {
  background: var(--color-exp-fill);
}
.frac {
  background: var(--color-frac-fill);
}
</style>
