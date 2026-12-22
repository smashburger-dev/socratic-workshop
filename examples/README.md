# Example figures

17 pages, each one HTML file. Download a page and open it in a browser. It needs no installation, no server and no network. All pages are in English and have a light and a dark theme. They are laid out for 1280×720 and rearranged for a phone.

The [main README](../README.md#figures) shows most of them in motion.

Where a page has an i, it lists what is simplified. The tables below say it in short.

## Taken apart

Exploded views. Drag to turn, scroll to go from the bird's-eye view down to eye level and closer. Point at a part for its name, click it for its job and its dimensions. With a part open, Up and Down go to its neighbors. The button with the arrow saves the current view as a PNG or SVG with the names of the parts.

| Page | What you can do | What is simplified |
| --- | --- | --- |
| [50 mm lens](prime-lens-50mm.html) | Take seven nested assemblies apart, cut the lens open, and close the iris from f/1.4 to f/16 with nine blades that really turn. Recall (key R) hides each part's name and job until you have said what it is for. | Typical dimensions, simplified optics. |
| [Bicycle hub](bicycle-hub.html) | See why the wheel runs on: take the freewheel apart, cut it lengthwise or across, scrub through a short ride and watch the pawls bite and click. | Common layout with three pawls and 24 teeth. Motion is 40 times slower than on a real ride. |
| [Key switch](keyboard-switch.html) | Hold the cap to press the key: stem, spring and contacts follow one travel. Cut it open to watch the contact close. Recall works here too. | A typical linear switch. Dimensions and forces are typical values. |
| [MacBook Pro](macbook-pro.html) | Open up the 14-inch model with PROLED XDR Display: the layers of the lid (glass, tandem OLED with built-in touch sensor, camera, shell) and the base. | Apple's published specs, announced 28 October 2026. Proportions are illustrative. Items marked reported come from press coverage. |
| [Studio Display XDR](studio-display-xdr.html) | Go from the glass to the back. Drive the backlight and see which of the 2,304 zones light up. | Apple specs. Generic mini-LED layers are marked typical. |
| [Flashlight](flashlight.html) | Follow the parts along the beam. | A generic light with two AA cells and typical values. |
| [Limo door](limo-door.html) | Look through the thickness of the door: tiled ceramic, steel and light metals in a hollow frame, and a five-ply window. Cut it open to see the layers in place. | Public reporting only. The order and thickness of the layers are illustrative. |

## Causes and processes

Most of these pages have a panel beside the picture with a curve, the numbers and one sentence about what is happening. It follows every move. The engine, the lock, the watershed and the handshake can also be gone through step by step, forward and back.

| Page | What you can do | What is simplified |
| --- | --- | --- |
| [Aortic valve](heart-valve.html) | See why a valve without muscle opens and shuts: change two pressures and scrub through one heartbeat. Cusps, blood and curves follow from one small model. | Typical adult sizes. The blood cells are far too large, the eddies are sketched. |
| [Petrol engine](petrol-engine.html) | Turn the crank through intake, compression, power and exhaust, and see which stroke gives work and which ones cost it. Switch the spark off and compare. | One cylinder with typical timing, throttle almost open. The pressure is computed from one simple gas law, not measured. |
| [Pin tumbler lock](pin-tumbler-lock.html) | Slide a key in and watch five stacks of pins. Try the right key, two wrongly cut ones and a blank. The plug turns only when every stack splits at the shear line. | Cuts, pins and plug have the sizes of a common house lock. Keyway, housing and springs are simplified. |
| [Watershed](watershed.html) | Move the rain and the yearly recharge on a block of land between two rivers. What runs off and what soaks in can end in different rivers. | Steady water table (Dupuit). Heights are drawn about four times too tall. |
| [TCP handshake](tcp-handshake.html) | Change the delay, lose one of the three messages, or let an old one turn up, and see what each side knows at every moment. | The same delay for every message. The first timer is 1 s. |

## With a task panel

| Page | What you can do | What is simplified |
| --- | --- | --- |
| [Gradient descent](gradient-descent.html) | Change the learning rate, check the preview of the next step, then run, pause or advance the path. | An exact one-dimensional quadratic, a fixed positive learning rate, no noise. |
| [Spanish word order](spanish-word-order.html) | Say where the color adjective goes, then compare the English and the Spanish sentence tile by tile. | Neutral placement of a color adjective in this one sentence, not a rule for every Spanish adjective. |
| [Bottleneck](bottleneck.html) | Change the capacity of three stations and compare it with the output of the line. | Deterministic serial production with enough material, demand and buffers. |
| [L2 regularization](l2-regularization.html) | Move λ and watch a degree-7 ridge fit, its residuals, its weights and the validation error change together. | 12 training and 6 validation points from `0.65 sin(2.1x) + 0.18x` with fixed noise. |
| [Balance rig](ridge-rig.html) | Turn a tension wheel and watch six spring-held carriages pull the same weights toward zero, with a dial for the validation error. | A physical analogy for L2 weight decay (Hooke's law, `½ k w²`). |

## What they are not

These pages explain everything at once. A hint figure in a session holds only the current hint, in its source code as well. The pages are not recordings of real tutoring sessions and no evidence that the method works.

## Ask for your own

Start the skill and describe what you want to see. The result will differ from the pages here.

```text
Build a full-explanation figure of gradient descent on f(x) = (x - 3)^2
that shows the next step while I change the learning rate.
```

```text
Build a full-explanation figure of a production line with three stations.
I want to find the bottleneck myself.
```

New figures are made from one short script with [make.py](../assets/make.py), which also checks them. [grammar.md](../references/grammar.md) describes how. Pages with a task panel start from [visualization-shell.html](../assets/visualization-shell.html).
