<img src="images/cover.webp" alt="A Formula 1 style wheel on a round piece of track, bending as it corners, with a red arrow for the sideways force.">

# TYRELAB

In a corner, a whole racing car hangs on four patches of rubber, each smaller than half a sheet of paper. I wanted anyone to understand what happens in there, just by playing with it.

Steer, press the car down with its wings, heat the tire, lean the wheel. The rubber bends, grips, then slides. One sentence tells you why.

## Play

Download the project and open `index.html` in a browser. There is nothing to install and nothing to build. It works on a phone, in English, French and Spanish.

Start with **Too much steering**, then look **From below**:

<img src="images/below.webp" alt="The tire seen from below. Most of the contact patch is red, which means it slides. Only the front edge still holds, in green.">

Green dots hold the road, red ones slide. Steering more barely helps now. That's what drivers mean when they say a tire has let go.

## What's calculated, and what isn't

Each time you move something, the contact between rubber and road is calculated again, point by point: how hard each point presses, how far it stretches, and whether it still holds.

The tire's shape follows the 2026 rules: a 280/705-18 tire on a 463 mm rim, with the ring cover that every car must carry. The bending is drawn about three times larger than it is, so you can see it. The paint is mine.

Forces are shown in kilograms: the weight that would press just as hard. Few people can picture a newton.

The grip, temperature and downforce values are **illustrative**. They give believable trends, not the numbers of a real Formula 1 tire, which teams keep secret.

Known weakness: with very little weight on it, this tire keeps gaining grip as you steer, where a real one would level off.

## Privacy

The page collects nothing and stores nothing. It loads its two typefaces from Google Fonts, so Google sees the address of whoever opens it. Remove the two `fonts` lines in `index.html` to avoid that. It then uses the typefaces of the computer.

## Checked

The [tests](tests/physics.test.js) hold the model to what must stay true:

- The road carries exactly the weight on the tire.
- With the wheel upright, going straight pushes nothing sideways, and left and right are mirror images. Leaning the wheel adds a small push of its own, as on a real car.
- The rubber never pushes harder than friction allows.
- Under a heavy load, 650 kg, grip rises as you steer, peaks between 5 and 10 degrees, then drops. Under a light one, it keeps creeping up.
- More weight gives more grip, but less friction for each kilo.
- Each tire works best near its own temperature. The soft one has the most grip to give, but it bends more, so at small angles the hard one answers first.

Run them with `node --test tests/*.test.js`.

## How it's made

About 1,000 lines of JavaScript and WebGL, with no library and no 3D file. The wheel, the letters on the rubber and the road are drawn by code. I chose what to show and how it should feel, and rewrote every sentence until it was simple. Claude Code wrote most of the code. The first version of the physics came from a prototype I had made with ChatGPT in October 2026.

[MIT license](LICENSE). Not affiliated with Formula 1, the FIA or any tire maker. Made by [Adrien Edoukou](https://github.com/AdrienEdoukou).
