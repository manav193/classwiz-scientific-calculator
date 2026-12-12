/**
 * Complex Number Engine for ClassWiz Mode 2 (CMPLX).
 * Supports Rectangular (a + bi) and Polar (r∠θ) arithmetic & conversions.
 */
import { formatDecimal, recognizeExact, formatExact } from './exact.js';

export function angleToRad(angle, mode = 'DEG') {
  if (mode === 'DEG') return (angle * Math.PI) / 180;
  if (mode === 'GRAD') return (angle * Math.PI) / 200;
  return angle;
}

export function radToAngle(rad, mode = 'DEG') {
  if (mode === 'DEG') return (rad * 180) / Math.PI;
  if (mode === 'GRAD') return (rad * 200) / Math.PI;
  return rad;
}

export function cleanZero(x) {
  return Math.abs(x) < 1e-12 ? 0 : x;
}

export class Complex {
  constructor(re = 0, im = 0) {
    this.re = cleanZero(re);
    this.im = cleanZero(im);
  }

  static fromPolar(r, theta, angleMode = 'DEG') {
    const rad = angleToRad(theta, angleMode);
    return new Complex(r * Math.cos(rad), r * Math.sin(rad));
  }

  abs() {
    return Math.hypot(this.re, this.im);
  }

  arg(angleMode = 'DEG') {
    if (this.re === 0 && this.im === 0) return 0;
    return cleanZero(radToAngle(Math.atan2(this.im, this.re), angleMode));
  }

  conj() {
    return new Complex(this.re, -this.im);
  }

  add(other) {
    return new Complex(this.re + other.re, this.im + other.im);
  }

  sub(other) {
    return new Complex(this.re - other.re, this.im - other.im);
  }

  mul(other) {
    return new Complex(
      this.re * other.re - this.im * other.im,
      this.re * other.im + this.im * other.re
    );
  }

  div(other) {
    const denom = other.re * other.re + other.im * other.im;
    if (denom === 0) throw new Error('Math ERROR');
    return new Complex(
      (this.re * other.re + this.im * other.im) / denom,
      (this.im * other.re - this.re * other.im) / denom
    );
  }

  neg() {
    return new Complex(-this.re, -this.im);
  }

  exp() {
    const e = Math.exp(this.re);
    return new Complex(e * Math.cos(this.im), e * Math.sin(this.im));
  }

  ln() {
    const r = this.abs();
    if (r === 0) throw new Error('Math ERROR');
    return new Complex(Math.log(r), Math.atan2(this.im, this.re));
  }

  sqrt() {
    const r = this.abs();
    if (r === 0) return new Complex(0, 0);
    const theta = Math.atan2(this.im, this.re) / 2;
    const sr = Math.sqrt(r);
    return new Complex(sr * Math.cos(theta), sr * Math.sin(theta));
  }

  pow(other) {
    if (this.re === 0 && this.im === 0) {
      if (other.re === 0 && other.im === 0) return new Complex(1, 0);
      if (other.re > 0 && other.im === 0) return new Complex(0, 0);
      throw new Error('Math ERROR');
    }
    if (other.im === 0 && Number.isInteger(other.re) && Math.abs(other.re) <= 20) {
      const n = other.re;
      if (n === 0) return new Complex(1, 0);
      let res = new Complex(1, 0);
      const base = n < 0 ? new Complex(1, 0).div(this) : this;
      const steps = Math.abs(n);
      for (let i = 0; i < steps; i++) res = res.mul(base);
      return res;
    }
    return this.ln().mul(other).exp();
  }

  sin() {
    return new Complex(
      Math.sin(this.re) * Math.cosh(this.im),
      Math.cos(this.re) * Math.sinh(this.im)
    );
  }

  cos() {
    return new Complex(
      Math.cos(this.re) * Math.cosh(this.im),
      -Math.sin(this.re) * Math.sinh(this.im)
    );
  }

  tan() {
    return this.sin().div(this.cos());
  }

  sinh() {
    return new Complex(
      Math.sinh(this.re) * Math.cos(this.im),
      Math.cosh(this.re) * Math.sin(this.im)
    );
  }

  cosh() {
    return new Complex(
      Math.cosh(this.re) * Math.cos(this.im),
      Math.sinh(this.re) * Math.sin(this.im)
    );
  }

  tanh() {
    return this.sinh().div(this.cosh());
  }

  formatRect({ exact = false } = {}) {
    const re = cleanZero(this.re);
    const im = cleanZero(this.im);
    const fmt = (v) => {
      if (exact) {
        const ex = recognizeExact(v);
        if (ex) {
          const s = formatExact(ex);
          if (s) return s;
        }
      }
      return formatDecimal(v);
    };
    if (im === 0) return fmt(re);
    const imAbs = Math.abs(im);
    const imStr = imAbs === 1 ? 'i' : `${fmt(imAbs)}i`;
    if (re === 0) return im < 0 ? `-${imStr}` : imStr;
    return `${fmt(re)} ${im < 0 ? '-' : '+'} ${imStr}`;
  }

  formatPolar(angleMode = 'DEG', { exact = false } = {}) {
    const r = cleanZero(this.abs());
    const theta = cleanZero(this.arg(angleMode));
    const fmt = (v) => {
      if (exact) {
        const ex = recognizeExact(v);
        if (ex) {
          const s = formatExact(ex);
          if (s) return s;
        }
      }
      return formatDecimal(v);
    };
    return `${fmt(r)}∠${fmt(theta)}`;
  }
}
