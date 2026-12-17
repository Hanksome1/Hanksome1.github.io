---
# 由 tools/sync-vault.js 從 Obsidian vault 產生，請到 vault 修改原始筆記
title: Quantumn Mechanics
date: '2026-09-12'
updated: '2026-12-17 11:07:12'
tags:
  - QM
aliases:
  - QM
permalink: notes/quantumn-mechanics/
synced: obsidian
---

[[Quantum Mechanics.svg]]
# Course Note 
##### Quantum Mechanic Basic & Background 
- [[QM introduction]] : Introduction of quantum mechanic
- [[QM Math]] : QM math introduction, introducing ket, bra, and basic math skills. 
- [[QM operation]] : operation in quantum mechanic
- [[Classical Mechanic & Quantumn Mechanic]]
- [[QM Double Slit Experiment]] : Double slit experiment 
##### Quantum Postulate and Basic Calculation
- [[QM Quantum Postulate]] : Four Fundamental Quantum Postulates 
- [[QM Finite Hilbert Space Calculation Example]] : Boron Atom under magnetic field example. 
### Quantum Tunneling Effect 
- [[QM Particle in Box]] : QM particle in box 
- [[Probability Conservation in QM]] : conservation equation embedded in schordinger equation. 
- [[Quantum Scattering]] : Quantum Scattering 1D case

### Introduction Heisenberg Matrix Mechanics
- [[Heisenberg Equation]]
- QM in Energy Basis

---
### Uncertainty Principle 
- QM Uncertainty Principle
- QM Particle

> [!bug] Quantum Postulate Number2 Is Wrong???
> QP number 2 Explanation : 在有限維的前提下面，QP number2其實會是錯誤的

### Path Integral 
- QM Path Integral

---
### 動畫推導（Shankar Ch. 9–13）
##### Ch. 9 測不準關係
- [測不準關係圖解](https://hanksome1.github.io/lab/uncertainty/) : 數波峰的直覺到最小波包，再估氫原子的大小
- [測不準關係逐行推導](https://hanksome1.github.io/lab/uncertainty-derivation/) : §9.2–9.3，Schwarz 不等式與最小波包
##### Ch. 10 全同粒子
- [全同粒子逐行推導](https://hanksome1.github.io/lab/identical-particles/) : 交換對稱、Pauli 不相容、玻色子靠近與費米子分開
##### Ch. 11 對稱與守恆
- [空間平移與動量守恆](https://hanksome1.github.io/lab/translation-derivation/) : §11.1–11.2，生成元 P 與 [P, H] = 0
- [時間平移與能量守恆](https://hanksome1.github.io/lab/time-translation-derivation/) : §11.3，∂H/∂t = 0 與熱平衡 e^{−H/kT}/Z
- [宇稱與宇稱守恆](https://hanksome1.github.io/lab/parity-derivation/) : §11.4，Π² = I、選擇定則與鈷 60 實驗
- [Poincaré 群逐行推導](https://hanksome1.github.io/lab/poincare-derivation/) : boost 生成元、[K₁, K₂] = −iJ₃ 與微中子的手性
##### Ch. 12 角動量
- [二維轉動與角動量的量子化](https://hanksome1.github.io/lab/rotation-2d-derivation/) : §12.2–12.3，L_z = −iħ∂/∂φ 與整數倍的 ħ
- [圓對稱的位能與離心牆](https://hanksome1.github.io/lab/round-potential-derivation/) : §12.3，徑向方程、Bessel 函數與量子圍欄
- [三維轉動與角動量的對易關係](https://hanksome1.github.io/lab/rotation-3d-derivation/) : §12.4，[L_x, L_y] = iħL_z
- [角動量的階梯](https://hanksome1.github.io/lab/angular-ladder-derivation/) : §12.5，L± 升降與 j = 0, ½, 1, 3/2…
- [球諧函數與中心力場](https://hanksome1.github.io/lab/spherical-harmonics-derivation/) : §12.5–12.6，Y_ℓm、離心牆與 CO 轉動譜
##### Ch. 13 氫原子
- [氫原子 1：降成一維](https://hanksome1.github.io/lab/hydrogen-radial-derivation/) : U = rR 與一維的徑向方程
- [氫原子 2：調出能階](https://hanksome1.github.io/lab/hydrogen-levels-derivation/) : 級數必須停下來，E_n = −Ry/n²
- [氫原子 3：電子在哪裡](https://hanksome1.github.io/lab/hydrogen-orbitals-derivation/) : 機率 |U|²、r* = n²a₀ 與節點
- [氫原子 4：virial 定理與光譜](https://hanksome1.github.io/lab/hydrogen-virial-spectra-derivation/) : 2⟨T⟩ + ⟨V⟩ = 0、Lyman 與 Balmer 線
- [氫原子 5：少了什麼](https://hanksome1.github.io/lab/hydrogen-transitions-derivation/) : 躍遷振幅、選擇定則與週期表

---
# Homework 
- QM midterm1

---
### Important Equation in Quantum Mechanics 
##### Eistein Proposal for Photon 
$$
\begin{align}
 E = \hbar \omega \\
 \vec{k}  = \frac{\vec{p}}{\hat{h}}
\end{align}
$$
### Shordinger Equation 
$$
i\hat{h} \frac{d}{dt} \ket{\psi}  = \hat{H} \ket{\psi} 
$$
in which, the H operator is 
$$
\hat{H} = \frac{p^{2}}{2m} + \hat{V}  
$$
##### Normal Model Solution 
$$
\ket{\psi }  = \phi e^{iEt/\hat{h}}
$$
對很多後面的公式解，我們都是把這個帶入我們equation當中（他可以符合shordinger equation裡面的一階微分方程）

### Time Independent Schordinger Equation 
given 
$$
\ket{\psi }  = \phi e^{iEt/\hat{h}}
$$
$$
 E\phi = -\frac{\hat{h}}{2m} \frac{d^{2}\phi}{dx^{2}}+V\phi
$$
