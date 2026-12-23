# GA2 lucky draw odds

Mark the gear you already have and see your real chance of gold, red and green in the GetAmped2 lucky draws.

**Open it: https://joaovitorpsilva.github.io/ga2-draws/**

- Covers the Mega Lucky Draw (100 prizes) and the standard draws (20 prizes).
- Shows the next draw, and up to 50 draws ahead: at least one of a tier, new gear on average, and one piece you want.
- What you mark is kept in your browser only.

See also: [synthesis odds](https://github.com/JoaoVitorPSilva/ga2-synthesis).

## How the odds are worked out

Every prize has a weight. The chance of a prize is its weight divided by the weight of everything still in the machine.

| | Gold | Red | Green | Blue | Grey |
|---|---|---|---|---|---|
| Mega | 40 gear, 250 each | 32 gear + 8 materials, 300 each | 20 items, 350 each | | |
| Standard | 4 gear, 250 each | 4 gear, 300 each | 4 gear, 350 each | 4 items, 400 each | 4 items, 400 each |

Gear you own leaves the machine, even between the draws of the same x5. Materials and other items stay. That is why the Mega gets worse for gold as you collect it, and a standard draw gets better for gold as you collect its red and green gear.

The results are exact, and the tests compare them with a separate simulation. The weights come from the draw table in the GetFlix game files (December 2026), and the server can change them.

## Run it

It's a static page with no build step.

```
python3 -m http.server   # then open http://localhost:8000
npm test                 # needs Node 20 or newer
```

Fan-made, not affiliated with GetAmped2 or its publishers. Capsule pictures belong to their owners.
