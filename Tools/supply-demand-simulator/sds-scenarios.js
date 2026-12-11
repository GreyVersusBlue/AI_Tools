/* sds-scenarios.js — the 20 scenario cards of 145 Supply & Demand Simulator (improvement list H15 part 2, AI-267).
   `window.SupplyDemandScenarios`. Data only: no DOM, no storage. What a card DOES to the market is worked out by
   SupplyDemandModel.applyScenario (sds-model.js), and Tools/supply-demand-simulator/test/sds-model.test.mjs
   (npm run test:supply-demand) holds every card's stated price and quantity change to what the model does.

   A card: { id, market, text, curve, direction, price, quantity, why } and, by kind,
     curve 'demand' | 'supply'   direction 'right' | 'left'; the reveal shifts that line
                                 SupplyDemandModel.SCENARIO_STEPS steps (2, which is 10 on the price axis); price and quantity are 'up' or 'down'.
     curve 'both'                direction { demand: 'right' | 'left', supply: 'right' | 'left' }; `steps` says how
                                 far each line moves in the picture ({ demand: 2, supply: 1 }); the change the
                                 model leaves to the sizes of the two shifts is 'either', never a guess.
     curve 'control'             direction 'ceiling' | 'floor'; `offset` puts the legal price that many dollars
                                 from the market price; `gap` is 'shortage' or 'surplus'; price is the price paid,
                                 quantity the amount bought and sold.
   `market` names the good the card is about, and `why` is one sentence in plain words.
   The order is the spec's: 4 demand right, 4 demand left, 4 supply left, 4 supply right, 2 both, 2 controls. */
(function (root) {
  'use strict';

  var CARDS = [
    /* demand shifts right: price up, quantity up */
    { id: 'heat-wave-ice-cream', market: 'Ice cream', curve: 'demand', direction: 'right', price: 'up', quantity: 'up',
      text: 'A heat wave sends people out to buy ice cream.',
      why: 'Hot weather makes people want more ice cream at every price, so demand shifts right and both the price and the quantity rise.' },
    { id: 'healthy-blueberries', market: 'Blueberries', curve: 'demand', direction: 'right', price: 'up', quantity: 'up',
      text: 'A study in the news says blueberries are very good for your health.',
      why: 'Hearing that blueberries are healthy makes more people want them at every price, so demand shifts right.' },
    { id: 'incomes-rise-bikes', market: 'New bikes', curve: 'demand', direction: 'right', price: 'up', quantity: 'up',
      text: 'Incomes in the town rise, and more families want to buy new bikes.',
      why: 'A new bike is a normal good, something people buy more of when they earn more, so demand shifts right.' },
    { id: 'show-game-console', market: 'A game console', curve: 'demand', direction: 'right', price: 'up', quantity: 'up',
      text: 'A popular new streaming show features a game console, and many viewers now want one.',
      why: 'The show made more people want the console at every price, so demand shifts right.' },

    /* demand shifts left: price down, quantity down */
    { id: 'toy-out-of-fashion', market: 'Last year’s hit toy', curve: 'demand', direction: 'left', price: 'down', quantity: 'down',
      text: 'Last year’s most popular toy goes out of fashion.',
      why: 'Fewer people want the toy at any price, so demand shifts left and both the price and the quantity fall.' },
    { id: 'incomes-fall-restaurants', market: 'Restaurant meals', curve: 'demand', direction: 'left', price: 'down', quantity: 'down',
      text: 'Incomes in the town fall, and families eat out at restaurants less often.',
      why: 'Restaurant meals are a normal good, so when people earn less they buy fewer at every price and demand shifts left.' },
    { id: 'cheaper-tea-coffee', market: 'Coffee', curve: 'demand', direction: 'left', price: 'down', quantity: 'down',
      text: 'The price of tea drops, and some coffee drinkers switch to tea.',
      why: 'Tea is a substitute for coffee, so when tea gets cheaper people want less coffee at every price and the demand for coffee shifts left.' },
    { id: 'gas-prices-suvs', market: 'Large SUVs', curve: 'demand', direction: 'left', price: 'down', quantity: 'down',
      text: 'Gas prices jump, and fewer people want a large SUV that uses a lot of gas.',
      why: 'Gas and SUVs are used together, so when gas costs more people want fewer SUVs at every price and demand shifts left.' },

    /* supply shifts left: price up, quantity down */
    { id: 'frost-oranges', market: 'Oranges', curve: 'supply', direction: 'left', price: 'up', quantity: 'down',
      text: 'A frost destroys much of the orange crop.',
      why: 'With fewer oranges to sell, growers offer less at every price, so supply shifts left: the price rises and the quantity falls.' },
    { id: 'cocoa-cost-chocolate', market: 'Chocolate', curve: 'supply', direction: 'left', price: 'up', quantity: 'down',
      text: 'The cost of cocoa rises for chocolate makers.',
      why: 'Making chocolate now costs more, so makers offer less chocolate at every price and supply shifts left.' },
    { id: 'strike-bicycles', market: 'Bicycles', curve: 'supply', direction: 'left', price: 'up', quantity: 'down',
      text: 'A strike stops work at a big bicycle factory.',
      why: 'The factory makes no bikes during the strike, so fewer bikes are offered at every price and supply shifts left.' },
    { id: 'tax-per-unit', market: 'Video games', curve: 'supply', direction: 'left', price: 'up', quantity: 'down',
      text: 'The government adds a new tax that sellers pay on each video game they sell.',
      why: 'A tax on each game sold raises sellers’ costs, so they offer fewer games at every price and supply shifts left.' },

    /* supply shifts right: price down, quantity up */
    { id: 'farm-technology-wheat', market: 'Wheat', curve: 'supply', direction: 'right', price: 'down', quantity: 'up',
      text: 'New farming technology lowers the cost of growing wheat.',
      why: 'Lower costs let farmers offer more wheat at every price, so supply shifts right: the price falls and the quantity rises.' },
    { id: 'good-weather-corn', market: 'Corn', curve: 'supply', direction: 'right', price: 'down', quantity: 'up',
      text: 'Good weather gives farmers a big corn harvest.',
      why: 'A bigger harvest means more corn is offered at every price, so supply shifts right.' },
    { id: 'more-taco-trucks', market: 'Tacos downtown', curve: 'supply', direction: 'right', price: 'down', quantity: 'up',
      text: 'Five more taco trucks start selling tacos downtown.',
      why: 'More sellers means more tacos are offered at every price, so supply shifts right.' },
    { id: 'cheaper-shipping-sneakers', market: 'Sneakers', curve: 'supply', direction: 'right', price: 'down', quantity: 'up',
      text: 'A cheaper way to ship sneakers from the factory to stores is found.',
      why: 'Cheaper shipping lowers sellers’ costs, so they offer more sneakers at every price and supply shifts right.' },

    /* both lines shift: one change is certain, the other depends on which shift is bigger */
    { id: 'school-notebooks', market: 'Notebooks', curve: 'both', direction: { demand: 'right', supply: 'right' },
      steps: { demand: 2, supply: 1 }, price: 'either', quantity: 'up',
      text: 'School starts, so students need notebooks, and at the same time a paper mill expands and makes paper cheaper for notebook makers.',
      why: 'Demand and supply both shift right, so the quantity rises for sure, but the price rises or falls depending on which shift is bigger.' },
    { id: 'lemonade-heat-frost', market: 'Lemonade', curve: 'both', direction: { demand: 'right', supply: 'left' },
      steps: { demand: 1, supply: 2 }, price: 'up', quantity: 'either',
      text: 'A heat wave makes people want lemonade, and at the same time a frost destroys many of the lemons used to make it.',
      why: 'Demand shifts right and supply shifts left, so the price rises for sure, but the quantity rises or falls depending on which shift is bigger.' },

    /* a price control: the legal price is set away from the market price */
    { id: 'rent-ceiling', market: 'Apartments to rent', curve: 'control', direction: 'ceiling', offset: -15, gap: 'shortage',
      price: 'down', quantity: 'down',
      text: 'The city passes a law that caps rent below the market price.',
      why: 'At the lower legal rent more people want apartments than landlords offer, so there is a shortage and fewer apartments are rented.' },
    { id: 'milk-floor', market: 'Milk', curve: 'control', direction: 'floor', offset: 15, gap: 'surplus',
      price: 'up', quantity: 'down',
      text: 'The government sets a minimum price for milk above the market price.',
      why: 'At the higher legal price farmers offer more milk than people want to buy, so there is a surplus and less milk is sold.' }
  ];

  root.SupplyDemandScenarios = { CARDS: CARDS };
})(typeof window !== 'undefined' ? window : globalThis);
