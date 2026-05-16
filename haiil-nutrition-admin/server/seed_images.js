const pool = require('./db');
require('dotenv').config();

const imageUpdates = [
    {
        "name": "Apple",
        "url": "https://www.themealdb.com/images/ingredients/Apple.png"
    },
    {
        "name": "Banana",
        "url": "https://www.themealdb.com/images/ingredients/Banana.png"
    },
    {
        "name": "Orange",
        "url": "https://www.themealdb.com/images/ingredients/Orange.png"
    },
    {
        "name": "Mandarin",
        "url": "https://www.themealdb.com/images/ingredients/Mandarin.png"
    },
    {
        "name": "Tangerine",
        "url": "https://www.themealdb.com/images/ingredients/Tangerine.png"
    },
    {
        "name": "Lemon",
        "url": "https://www.themealdb.com/images/ingredients/Lemon.png"
    },
    {
        "name": "Lime",
        "url": "https://www.themealdb.com/images/ingredients/Lime.png"
    },
    {
        "name": "Grapefruit",
        "url": "https://www.themealdb.com/images/ingredients/Grapefruit.png"
    },
    {
        "name": "Mango",
        "url": "https://www.themealdb.com/images/ingredients/Mango.png"
    },
    {
        "name": "Papaya",
        "url": "https://www.themealdb.com/images/ingredients/Papaya.png"
    },
    {
        "name": "Pineapple",
        "url": "https://www.themealdb.com/images/ingredients/Pineapple.png"
    },
    {
        "name": "Watermelon",
        "url": "https://www.themealdb.com/images/ingredients/Watermelon.png"
    },
    {
        "name": "Cantaloupe",
        "url": "https://www.themealdb.com/images/ingredients/Cantaloupe.png"
    },
    {
        "name": "Honeydew",
        "url": "https://www.themealdb.com/images/ingredients/Honeydew.png"
    },
    {
        "name": "Avocado",
        "url": "https://www.themealdb.com/images/ingredients/Avocado.png"
    },
    {
        "name": "Guava",
        "url": "https://www.themealdb.com/images/ingredients/Guava.png"
    },
    {
        "name": "Pomegranate",
        "url": "https://www.themealdb.com/images/ingredients/Pomegranate.png"
    },
    {
        "name": "Grapes",
        "url": "https://www.themealdb.com/images/ingredients/Grapes.png"
    },
    {
        "name": "Strawberry",
        "url": "https://www.themealdb.com/images/ingredients/Strawberry.png"
    },
    {
        "name": "Blueberry",
        "url": "https://www.themealdb.com/images/ingredients/Blueberry.png"
    },
    {
        "name": "Raspberry",
        "url": "https://www.themealdb.com/images/ingredients/Raspberry.png"
    },
    {
        "name": "Blackberry",
        "url": "https://www.themealdb.com/images/ingredients/Blackberry.png"
    },
    {
        "name": "Cherry",
        "url": "https://www.themealdb.com/images/ingredients/Cherry.png"
    },
    {
        "name": "Peach",
        "url": "https://www.themealdb.com/images/ingredients/Peach.png"
    },
    {
        "name": "Pear",
        "url": "https://www.themealdb.com/images/ingredients/Pear.png"
    },
    {
        "name": "Plum",
        "url": "https://www.themealdb.com/images/ingredients/Plum.png"
    },
    {
        "name": "Apricot",
        "url": "https://www.themealdb.com/images/ingredients/Apricot.png"
    },
    {
        "name": "Kiwi",
        "url": "https://www.themealdb.com/images/ingredients/Kiwi.png"
    },
    {
        "name": "Passion Fruit",
        "url": "https://www.themealdb.com/images/ingredients/Passion%20Fruit.png"
    },
    {
        "name": "Fig",
        "url": "https://www.themealdb.com/images/ingredients/Fig.png"
    },
    {
        "name": "Date",
        "url": "https://www.themealdb.com/images/ingredients/Date.png"
    },
    {
        "name": "Coconut",
        "url": "https://www.themealdb.com/images/ingredients/Coconut.png"
    },
    {
        "name": "Dragon Fruit",
        "url": "https://www.themealdb.com/images/ingredients/Dragon%20Fruit.png"
    },
    {
        "name": "Lychee",
        "url": "https://www.themealdb.com/images/ingredients/Lychee.png"
    },
    {
        "name": "Persimmon",
        "url": "https://www.themealdb.com/images/ingredients/Persimmon.png"
    },
    {
        "name": "Starfruit",
        "url": "https://www.themealdb.com/images/ingredients/Starfruit.png"
    },
    {
        "name": "Mulberry",
        "url": "https://www.themealdb.com/images/ingredients/Mulberry.png"
    },
    {
        "name": "Cranberry",
        "url": "https://www.themealdb.com/images/ingredients/Cranberry.png"
    },
    {
        "name": "Gooseberry",
        "url": "https://www.themealdb.com/images/ingredients/Gooseberry.png"
    },
    {
        "name": "Jackfruit",
        "url": "https://www.themealdb.com/images/ingredients/Jackfruit.png"
    },
    {
        "name": "Durian",
        "url": "https://www.themealdb.com/images/ingredients/Durian.png"
    },
    {
        "name": "Breadfruit",
        "url": "https://www.themealdb.com/images/ingredients/Breadfruit.png"
    },
    {
        "name": "Longan",
        "url": "https://www.themealdb.com/images/ingredients/Longan.png"
    },
    {
        "name": "Rambutan",
        "url": "https://www.themealdb.com/images/ingredients/Rambutan.png"
    },
    {
        "name": "Sapodilla",
        "url": "https://www.themealdb.com/images/ingredients/Sapodilla.png"
    },
    {
        "name": "Soursop",
        "url": "https://www.themealdb.com/images/ingredients/Soursop.png"
    },
    {
        "name": "Tamarind",
        "url": "https://www.themealdb.com/images/ingredients/Tamarind.png"
    },
    {
        "name": "Ugli Fruit",
        "url": "https://www.themealdb.com/images/ingredients/Ugli%20Fruit.png"
    },
    {
        "name": "Quince",
        "url": "https://www.themealdb.com/images/ingredients/Quince.png"
    },
    {
        "name": "Currant",
        "url": "https://www.themealdb.com/images/ingredients/Currant.png"
    },
    {
        "name": "Boysenberry",
        "url": "https://www.themealdb.com/images/ingredients/Boysenberry.png"
    },
    {
        "name": "Cloudberry",
        "url": "https://www.themealdb.com/images/ingredients/Cloudberry.png"
    },
    {
        "name": "Elderberry",
        "url": "https://www.themealdb.com/images/ingredients/Elderberry.png"
    },
    {
        "name": "Huckleberry",
        "url": "https://www.themealdb.com/images/ingredients/Huckleberry.png"
    },
    {
        "name": "Mangosteen",
        "url": "https://www.themealdb.com/images/ingredients/Mangosteen.png"
    },
    {
        "name": "Acerola",
        "url": "https://www.themealdb.com/images/ingredients/Acerola.png"
    },
    {
        "name": "Jujube",
        "url": "https://www.themealdb.com/images/ingredients/Jujube.png"
    },
    {
        "name": "Baobab Fruit",
        "url": "https://www.themealdb.com/images/ingredients/Baobab%20Fruit.png"
    },
    {
        "name": "Kumquat",
        "url": "https://www.themealdb.com/images/ingredients/Kumquat.png"
    },
    {
        "name": "Spinach",
        "url": "https://www.themealdb.com/images/ingredients/Spinach.png"
    },
    {
        "name": "Kale",
        "url": "https://www.themealdb.com/images/ingredients/Kale.png"
    },
    {
        "name": "Lettuce",
        "url": "https://www.themealdb.com/images/ingredients/Lettuce.png"
    },
    {
        "name": "Cabbage",
        "url": "https://www.themealdb.com/images/ingredients/Cabbage.png"
    },
    {
        "name": "Red Cabbage",
        "url": "https://www.themealdb.com/images/ingredients/Red%20Cabbage.png"
    },
    {
        "name": "Broccoli",
        "url": "https://www.themealdb.com/images/ingredients/Broccoli.png"
    },
    {
        "name": "Cauliflower",
        "url": "https://www.themealdb.com/images/ingredients/Cauliflower.png"
    },
    {
        "name": "Carrot",
        "url": "https://www.themealdb.com/images/ingredients/Carrot.png"
    },
    {
        "name": "Beetroot",
        "url": "https://www.themealdb.com/images/ingredients/Beetroot.png"
    },
    {
        "name": "Radish",
        "url": "https://www.themealdb.com/images/ingredients/Radish.png"
    },
    {
        "name": "Tomato",
        "url": "https://www.themealdb.com/images/ingredients/Tomato.png"
    },
    {
        "name": "Cucumber",
        "url": "https://www.themealdb.com/images/ingredients/Cucumber.png"
    },
    {
        "name": "Zucchini",
        "url": "https://www.themealdb.com/images/ingredients/Zucchini.png"
    },
    {
        "name": "Eggplant",
        "url": "https://www.themealdb.com/images/ingredients/Eggplant.png"
    },
    {
        "name": "Bell Pepper",
        "url": "https://www.themealdb.com/images/ingredients/Bell%20Pepper.png"
    },
    {
        "name": "Green Pepper",
        "url": "https://www.themealdb.com/images/ingredients/Green%20Pepper.png"
    },
    {
        "name": "Red Pepper",
        "url": "https://www.themealdb.com/images/ingredients/Red%20Pepper.png"
    },
    {
        "name": "Yellow Pepper",
        "url": "https://www.themealdb.com/images/ingredients/Yellow%20Pepper.png"
    },
    {
        "name": "Onion",
        "url": "https://www.themealdb.com/images/ingredients/Onion.png"
    },
    {
        "name": "Garlic",
        "url": "https://www.themealdb.com/images/ingredients/Garlic.png"
    },
    {
        "name": "Leek",
        "url": "https://www.themealdb.com/images/ingredients/Leek.png"
    },
    {
        "name": "Pumpkin",
        "url": "https://www.themealdb.com/images/ingredients/Pumpkin.png"
    },
    {
        "name": "Sweet Potato",
        "url": "https://www.themealdb.com/images/ingredients/Sweet%20Potato.png"
    },
    {
        "name": "Potato",
        "url": "https://www.themealdb.com/images/ingredients/Potato.png"
    },
    {
        "name": "Green Beans",
        "url": "https://www.themealdb.com/images/ingredients/Green%20Beans.png"
    },
    {
        "name": "Peas",
        "url": "https://www.themealdb.com/images/ingredients/Peas.png"
    },
    {
        "name": "Corn",
        "url": "https://www.themealdb.com/images/ingredients/Corn.png"
    },
    {
        "name": "Okra",
        "url": "https://www.themealdb.com/images/ingredients/Okra.png"
    },
    {
        "name": "Turnip",
        "url": "https://www.themealdb.com/images/ingredients/Turnip.png"
    },
    {
        "name": "Swiss Chard",
        "url": "https://www.themealdb.com/images/ingredients/Swiss%20Chard.png"
    },
    {
        "name": "Arugula",
        "url": "https://www.themealdb.com/images/ingredients/Arugula.png"
    },
    {
        "name": "Endive",
        "url": "https://www.themealdb.com/images/ingredients/Endive.png"
    },
    {
        "name": "Fennel",
        "url": "https://www.themealdb.com/images/ingredients/Fennel.png"
    },
    {
        "name": "Bok Choy",
        "url": "https://www.themealdb.com/images/ingredients/Bok%20Choy.png"
    },
    {
        "name": "Napa Cabbage",
        "url": "https://www.themealdb.com/images/ingredients/Napa%20Cabbage.png"
    },
    {
        "name": "Mustard Greens",
        "url": "https://www.themealdb.com/images/ingredients/Mustard%20Greens.png"
    },
    {
        "name": "Collard Greens",
        "url": "https://www.themealdb.com/images/ingredients/Collard%20Greens.png"
    },
    {
        "name": "Watercress",
        "url": "https://www.themealdb.com/images/ingredients/Watercress.png"
    },
    {
        "name": "Celery",
        "url": "https://www.themealdb.com/images/ingredients/Celery.png"
    },
    {
        "name": "Asparagus",
        "url": "https://www.themealdb.com/images/ingredients/Asparagus.png"
    },
    {
        "name": "Artichoke",
        "url": "https://www.themealdb.com/images/ingredients/Artichoke.png"
    },
    {
        "name": "Brussels Sprouts",
        "url": "https://www.themealdb.com/images/ingredients/Brussels%20Sprouts.png"
    },
    {
        "name": "Butternut Squash",
        "url": "https://www.themealdb.com/images/ingredients/Butternut%20Squash.png"
    },
    {
        "name": "Acorn Squash",
        "url": "https://www.themealdb.com/images/ingredients/Acorn%20Squash.png"
    },
    {
        "name": "Spaghetti Squash",
        "url": "https://www.themealdb.com/images/ingredients/Spaghetti%20Squash.png"
    },
    {
        "name": "Chayote",
        "url": "https://www.themealdb.com/images/ingredients/Chayote.png"
    },
    {
        "name": "Kohlrabi",
        "url": "https://www.themealdb.com/images/ingredients/Kohlrabi.png"
    },
    {
        "name": "Parsnip",
        "url": "https://www.themealdb.com/images/ingredients/Parsnip.png"
    },
    {
        "name": "Rutabaga",
        "url": "https://www.themealdb.com/images/ingredients/Rutabaga.png"
    },
    {
        "name": "Yam",
        "url": "https://www.themealdb.com/images/ingredients/Yam.png"
    },
    {
        "name": "Lotus Root",
        "url": "https://www.themealdb.com/images/ingredients/Lotus%20Root.png"
    },
    {
        "name": "Taro",
        "url": "https://www.themealdb.com/images/ingredients/Taro.png"
    },
    {
        "name": "Cassava",
        "url": "https://www.themealdb.com/images/ingredients/Cassava.png"
    },
    {
        "name": "Daikon",
        "url": "https://www.themealdb.com/images/ingredients/Daikon.png"
    },
    {
        "name": "Snow Peas",
        "url": "https://www.themealdb.com/images/ingredients/Snow%20Peas.png"
    },
    {
        "name": "Sugar Snap Peas",
        "url": "https://www.themealdb.com/images/ingredients/Sugar%20Snap%20Peas.png"
    },
    {
        "name": "Edamame",
        "url": "https://www.themealdb.com/images/ingredients/Edamame.png"
    },
    {
        "name": "Seaweed",
        "url": "https://www.themealdb.com/images/ingredients/Seaweed.png"
    },
    {
        "name": "Nori",
        "url": "https://www.themealdb.com/images/ingredients/Nori.png"
    },
    {
        "name": "Kelp",
        "url": "https://www.themealdb.com/images/ingredients/Kelp.png"
    },
    {
        "name": "Wakame",
        "url": "https://www.themealdb.com/images/ingredients/Wakame.png"
    },
    {
        "name": "Oats",
        "url": "https://www.themealdb.com/images/ingredients/Oats.png"
    },
    {
        "name": "Steel Cut Oats",
        "url": "https://www.themealdb.com/images/ingredients/Steel%20Cut%20Oats.png"
    },
    {
        "name": "Rolled Oats",
        "url": "https://www.themealdb.com/images/ingredients/Rolled%20Oats.png"
    },
    {
        "name": "Brown Rice",
        "url": "https://www.themealdb.com/images/ingredients/Brown%20Rice.png"
    },
    {
        "name": "White Rice",
        "url": "https://www.themealdb.com/images/ingredients/White%20Rice.png"
    },
    {
        "name": "Wild Rice",
        "url": "https://www.themealdb.com/images/ingredients/Wild%20Rice.png"
    },
    {
        "name": "Quinoa",
        "url": "https://www.themealdb.com/images/ingredients/Quinoa.png"
    },
    {
        "name": "Barley",
        "url": "https://www.themealdb.com/images/ingredients/Barley.png"
    },
    {
        "name": "Millet",
        "url": "https://www.themealdb.com/images/ingredients/Millet.png"
    },
    {
        "name": "Sorghum",
        "url": "https://www.themealdb.com/images/ingredients/Sorghum.png"
    },
    {
        "name": "Teff",
        "url": "https://www.themealdb.com/images/ingredients/Teff.png"
    },
    {
        "name": "Amaranth",
        "url": "https://www.themealdb.com/images/ingredients/Amaranth.png"
    },
    {
        "name": "Buckwheat",
        "url": "https://www.themealdb.com/images/ingredients/Buckwheat.png"
    },
    {
        "name": "Farro",
        "url": "https://www.themealdb.com/images/ingredients/Farro.png"
    },
    {
        "name": "Spelt",
        "url": "https://www.themealdb.com/images/ingredients/Spelt.png"
    },
    {
        "name": "Kamut",
        "url": "https://www.themealdb.com/images/ingredients/Kamut.png"
    },
    {
        "name": "Bulgur",
        "url": "https://www.themealdb.com/images/ingredients/Bulgur.png"
    },
    {
        "name": "Whole Wheat",
        "url": "https://www.themealdb.com/images/ingredients/Whole%20Wheat.png"
    },
    {
        "name": "Whole Wheat Bread",
        "url": "https://www.themealdb.com/images/ingredients/Whole%20Wheat%20Bread.png"
    },
    {
        "name": "Whole Grain Bread",
        "url": "https://www.themealdb.com/images/ingredients/Whole%20Grain%20Bread.png"
    },
    {
        "name": "Whole Grain Pasta",
        "url": "https://www.themealdb.com/images/ingredients/Whole%20Grain%20Pasta.png"
    },
    {
        "name": "Whole Wheat Pasta",
        "url": "https://www.themealdb.com/images/ingredients/Whole%20Wheat%20Pasta.png"
    },
    {
        "name": "Cornmeal",
        "url": "https://www.themealdb.com/images/ingredients/Cornmeal.png"
    },
    {
        "name": "Polenta",
        "url": "https://www.themealdb.com/images/ingredients/Polenta.png"
    },
    {
        "name": "Lentils",
        "url": "https://www.themealdb.com/images/ingredients/Lentils.png"
    },
    {
        "name": "Red Lentils",
        "url": "https://www.themealdb.com/images/ingredients/Red%20Lentils.png"
    },
    {
        "name": "Green Lentils",
        "url": "https://www.themealdb.com/images/ingredients/Green%20Lentils.png"
    },
    {
        "name": "Brown Lentils",
        "url": "https://www.themealdb.com/images/ingredients/Brown%20Lentils.png"
    },
    {
        "name": "Black Lentils",
        "url": "https://www.themealdb.com/images/ingredients/Black%20Lentils.png"
    },
    {
        "name": "Chickpeas",
        "url": "https://www.themealdb.com/images/ingredients/Chickpeas.png"
    },
    {
        "name": "Kidney Beans",
        "url": "https://www.themealdb.com/images/ingredients/Kidney%20Beans.png"
    },
    {
        "name": "Black Beans",
        "url": "https://www.themealdb.com/images/ingredients/Black%20Beans.png"
    },
    {
        "name": "Pinto Beans",
        "url": "https://www.themealdb.com/images/ingredients/Pinto%20Beans.png"
    },
    {
        "name": "Navy Beans",
        "url": "https://www.themealdb.com/images/ingredients/Navy%20Beans.png"
    },
    {
        "name": "Cannellini Beans",
        "url": "https://www.themealdb.com/images/ingredients/Cannellini%20Beans.png"
    },
    {
        "name": "Lima Beans",
        "url": "https://www.themealdb.com/images/ingredients/Lima%20Beans.png"
    },
    {
        "name": "Soybeans",
        "url": "https://www.themealdb.com/images/ingredients/Soybeans.png"
    },
    {
        "name": "Mung Beans",
        "url": "https://www.themealdb.com/images/ingredients/Mung%20Beans.png"
    },
    {
        "name": "Adzuki Beans",
        "url": "https://www.themealdb.com/images/ingredients/Adzuki%20Beans.png"
    },
    {
        "name": "Split Peas",
        "url": "https://www.themealdb.com/images/ingredients/Split%20Peas.png"
    },
    {
        "name": "Fava Beans",
        "url": "https://www.themealdb.com/images/ingredients/Fava%20Beans.png"
    },
    {
        "name": "Butter Beans",
        "url": "https://www.themealdb.com/images/ingredients/Butter%20Beans.png"
    },
    {
        "name": "Chicken",
        "url": "https://www.themealdb.com/images/ingredients/Chicken.png"
    },
    {
        "name": "Chicken Breast",
        "url": "https://www.themealdb.com/images/ingredients/Chicken%20Breast.png"
    },
    {
        "name": "Chicken Thigh",
        "url": "https://www.themealdb.com/images/ingredients/Chicken%20Thigh.png"
    },
    {
        "name": "Turkey",
        "url": "https://www.themealdb.com/images/ingredients/Turkey.png"
    },
    {
        "name": "Lean Beef",
        "url": "https://www.themealdb.com/images/ingredients/Lean%20Beef.png"
    },
    {
        "name": "Beef Steak",
        "url": "https://www.themealdb.com/images/ingredients/Beef%20Steak.png"
    },
    {
        "name": "Ground Beef",
        "url": "https://www.themealdb.com/images/ingredients/Ground%20Beef.png"
    },
    {
        "name": "Lamb",
        "url": "https://www.themealdb.com/images/ingredients/Lamb.png"
    },
    {
        "name": "Goat Meat",
        "url": "https://www.themealdb.com/images/ingredients/Goat%20Meat.png"
    },
    {
        "name": "Fish",
        "url": "https://www.themealdb.com/images/ingredients/Fish.png"
    },
    {
        "name": "Salmon",
        "url": "https://www.themealdb.com/images/ingredients/Salmon.png"
    },
    {
        "name": "Tuna",
        "url": "https://www.themealdb.com/images/ingredients/Tuna.png"
    },
    {
        "name": "Sardines",
        "url": "https://www.themealdb.com/images/ingredients/Sardines.png"
    },
    {
        "name": "Mackerel",
        "url": "https://www.themealdb.com/images/ingredients/Mackerel.png"
    },
    {
        "name": "Herring",
        "url": "https://www.themealdb.com/images/ingredients/Herring.png"
    },
    {
        "name": "Anchovies",
        "url": "https://www.themealdb.com/images/ingredients/Anchovies.png"
    },
    {
        "name": "Cod",
        "url": "https://www.themealdb.com/images/ingredients/Cod.png"
    },
    {
        "name": "Halibut",
        "url": "https://www.themealdb.com/images/ingredients/Halibut.png"
    },
    {
        "name": "Tilapia",
        "url": "https://www.themealdb.com/images/ingredients/Tilapia.png"
    },
    {
        "name": "Trout",
        "url": "https://www.themealdb.com/images/ingredients/Trout.png"
    },
    {
        "name": "Snapper",
        "url": "https://www.themealdb.com/images/ingredients/Snapper.png"
    },
    {
        "name": "Bass",
        "url": "https://www.themealdb.com/images/ingredients/Bass.png"
    },
    {
        "name": "Catfish",
        "url": "https://www.themealdb.com/images/ingredients/Catfish.png"
    },
    {
        "name": "Shrimp",
        "url": "https://www.themealdb.com/images/ingredients/Shrimp.png"
    },
    {
        "name": "Crab",
        "url": "https://www.themealdb.com/images/ingredients/Crab.png"
    },
    {
        "name": "Lobster",
        "url": "https://www.themealdb.com/images/ingredients/Lobster.png"
    },
    {
        "name": "Scallops",
        "url": "https://www.themealdb.com/images/ingredients/Scallops.png"
    },
    {
        "name": "Egg",
        "url": "https://www.themealdb.com/images/ingredients/Egg.png"
    },
    {
        "name": "Boiled Egg",
        "url": "https://www.themealdb.com/images/ingredients/Boiled%20Egg.png"
    },
    {
        "name": "Fried Egg",
        "url": "https://www.themealdb.com/images/ingredients/Fried%20Egg.png"
    },
    {
        "name": "Scrambled Egg",
        "url": "https://www.themealdb.com/images/ingredients/Scrambled%20Egg.png"
    },
    {
        "name": "Poached Egg",
        "url": "https://www.themealdb.com/images/ingredients/Poached%20Egg.png"
    },
    {
        "name": "Omelette",
        "url": "https://www.themealdb.com/images/ingredients/Omelette.png"
    },
    {
        "name": "Milk",
        "url": "https://www.themealdb.com/images/ingredients/Milk.png"
    },
    {
        "name": "Low Fat Milk",
        "url": "https://www.themealdb.com/images/ingredients/Low%20Fat%20Milk.png"
    },
    {
        "name": "Skim Milk",
        "url": "https://www.themealdb.com/images/ingredients/Skim%20Milk.png"
    },
    {
        "name": "Whole Milk",
        "url": "https://www.themealdb.com/images/ingredients/Whole%20Milk.png"
    },
    {
        "name": "Goat Milk",
        "url": "https://www.themealdb.com/images/ingredients/Goat%20Milk.png"
    },
    {
        "name": "Sheep Milk",
        "url": "https://www.themealdb.com/images/ingredients/Sheep%20Milk.png"
    },
    {
        "name": "Yogurt",
        "url": "https://www.themealdb.com/images/ingredients/Yogurt.png"
    },
    {
        "name": "Greek Yogurt",
        "url": "https://www.themealdb.com/images/ingredients/Greek%20Yogurt.png"
    },
    {
        "name": "Kefir",
        "url": "https://www.themealdb.com/images/ingredients/Kefir.png"
    },
    {
        "name": "Cheese",
        "url": "https://www.themealdb.com/images/ingredients/Cheese.png"
    },
    {
        "name": "Mozzarella",
        "url": "https://www.themealdb.com/images/ingredients/Mozzarella.png"
    },
    {
        "name": "Cheddar",
        "url": "https://www.themealdb.com/images/ingredients/Cheddar.png"
    },
    {
        "name": "Parmesan",
        "url": "https://www.themealdb.com/images/ingredients/Parmesan.png"
    },
    {
        "name": "Gouda",
        "url": "https://www.themealdb.com/images/ingredients/Gouda.png"
    },
    {
        "name": "Feta",
        "url": "https://www.themealdb.com/images/ingredients/Feta.png"
    },
    {
        "name": "Cottage Cheese",
        "url": "https://www.themealdb.com/images/ingredients/Cottage%20Cheese.png"
    },
    {
        "name": "Ricotta",
        "url": "https://www.themealdb.com/images/ingredients/Ricotta.png"
    },
    {
        "name": "Almonds",
        "url": "https://www.themealdb.com/images/ingredients/Almonds.png"
    },
    {
        "name": "Walnuts",
        "url": "https://www.themealdb.com/images/ingredients/Walnuts.png"
    },
    {
        "name": "Cashews",
        "url": "https://www.themealdb.com/images/ingredients/Cashews.png"
    },
    {
        "name": "Pistachios",
        "url": "https://www.themealdb.com/images/ingredients/Pistachios.png"
    },
    {
        "name": "Peanuts",
        "url": "https://www.themealdb.com/images/ingredients/Peanuts.png"
    },
    {
        "name": "Hazelnuts",
        "url": "https://www.themealdb.com/images/ingredients/Hazelnuts.png"
    },
    {
        "name": "Macadamia Nuts",
        "url": "https://www.themealdb.com/images/ingredients/Macadamia%20Nuts.png"
    },
    {
        "name": "Brazil Nuts",
        "url": "https://www.themealdb.com/images/ingredients/Brazil%20Nuts.png"
    },
    {
        "name": "Pecans",
        "url": "https://www.themealdb.com/images/ingredients/Pecans.png"
    },
    {
        "name": "Pine Nuts",
        "url": "https://www.themealdb.com/images/ingredients/Pine%20Nuts.png"
    },
    {
        "name": "Chia Seeds",
        "url": "https://www.themealdb.com/images/ingredients/Chia%20Seeds.png"
    },
    {
        "name": "Flax Seeds",
        "url": "https://www.themealdb.com/images/ingredients/Flax%20Seeds.png"
    },
    {
        "name": "Sunflower Seeds",
        "url": "https://www.themealdb.com/images/ingredients/Sunflower%20Seeds.png"
    },
    {
        "name": "Pumpkin Seeds",
        "url": "https://www.themealdb.com/images/ingredients/Pumpkin%20Seeds.png"
    },
    {
        "name": "Sesame Seeds",
        "url": "https://www.themealdb.com/images/ingredients/Sesame%20Seeds.png"
    },
    {
        "name": "Hemp Seeds",
        "url": "https://www.themealdb.com/images/ingredients/Hemp%20Seeds.png"
    },
    {
        "name": "Poppy Seeds",
        "url": "https://www.themealdb.com/images/ingredients/Poppy%20Seeds.png"
    },
    {
        "name": "Olive Oil",
        "url": "https://www.themealdb.com/images/ingredients/Olive%20Oil.png"
    },
    {
        "name": "Extra Virgin Olive Oil",
        "url": "https://www.themealdb.com/images/ingredients/Extra%20Virgin%20Olive%20Oil.png"
    },
    {
        "name": "Coconut Oil",
        "url": "https://www.themealdb.com/images/ingredients/Coconut%20Oil.png"
    },
    {
        "name": "Avocado Oil",
        "url": "https://www.themealdb.com/images/ingredients/Avocado%20Oil.png"
    },
    {
        "name": "Sesame Oil",
        "url": "https://www.themealdb.com/images/ingredients/Sesame%20Oil.png"
    },
    {
        "name": "Sunflower Oil",
        "url": "https://www.themealdb.com/images/ingredients/Sunflower%20Oil.png"
    },
    {
        "name": "Canola Oil",
        "url": "https://www.themealdb.com/images/ingredients/Canola%20Oil.png"
    },
    {
        "name": "Peanut Oil",
        "url": "https://www.themealdb.com/images/ingredients/Peanut%20Oil.png"
    },
    {
        "name": "Honey",
        "url": "https://www.themealdb.com/images/ingredients/Honey.png"
    },
    {
        "name": "Maple Syrup",
        "url": "https://www.themealdb.com/images/ingredients/Maple%20Syrup.png"
    },
    {
        "name": "Molasses",
        "url": "https://www.themealdb.com/images/ingredients/Molasses.png"
    },
    {
        "name": "Pizza",
        "url": "https://www.themealdb.com/images/ingredients/Pizza.png"
    },
    {
        "name": "Burger",
        "url": "https://www.themealdb.com/images/ingredients/Burger.png"
    },
    {
        "name": "Cheeseburger",
        "url": "https://www.themealdb.com/images/ingredients/Cheeseburger.png"
    },
    {
        "name": "Hamburger",
        "url": "https://www.themealdb.com/images/ingredients/Hamburger.png"
    },
    {
        "name": "Hot Dog",
        "url": "https://www.themealdb.com/images/ingredients/Hot%20Dog.png"
    },
    {
        "name": "Fried Chicken",
        "url": "https://www.themealdb.com/images/ingredients/Fried%20Chicken.png"
    },
    {
        "name": "Chicken Nuggets",
        "url": "https://www.themealdb.com/images/ingredients/Chicken%20Nuggets.png"
    },
    {
        "name": "Chicken Wings",
        "url": "https://www.themealdb.com/images/ingredients/Chicken%20Wings.png"
    },
    {
        "name": "French Fries",
        "url": "https://www.themealdb.com/images/ingredients/French%20Fries.png"
    },
    {
        "name": "Onion Rings",
        "url": "https://www.themealdb.com/images/ingredients/Onion%20Rings.png"
    },
    {
        "name": "Grilled Sandwich",
        "url": "https://www.themealdb.com/images/ingredients/Grilled%20Sandwich.png"
    },
    {
        "name": "Club Sandwich",
        "url": "https://www.themealdb.com/images/ingredients/Club%20Sandwich.png"
    },
    {
        "name": "Chicken Sandwich",
        "url": "https://www.themealdb.com/images/ingredients/Chicken%20Sandwich.png"
    },
    {
        "name": "Beef Sandwich",
        "url": "https://www.themealdb.com/images/ingredients/Beef%20Sandwich.png"
    },
    {
        "name": "Fish Sandwich",
        "url": "https://www.themealdb.com/images/ingredients/Fish%20Sandwich.png"
    },
    {
        "name": "Sub Sandwich",
        "url": "https://www.themealdb.com/images/ingredients/Sub%20Sandwich.png"
    },
    {
        "name": "Wrap",
        "url": "https://www.themealdb.com/images/ingredients/Wrap.png"
    },
    {
        "name": "Chicken Wrap",
        "url": "https://www.themealdb.com/images/ingredients/Chicken%20Wrap.png"
    },
    {
        "name": "Beef Wrap",
        "url": "https://www.themealdb.com/images/ingredients/Beef%20Wrap.png"
    },
    {
        "name": "Falafel Wrap",
        "url": "https://www.themealdb.com/images/ingredients/Falafel%20Wrap.png"
    },
    {
        "name": "Shawarma",
        "url": "https://www.themealdb.com/images/ingredients/Shawarma.png"
    },
    {
        "name": "Chicken Shawarma",
        "url": "https://www.themealdb.com/images/ingredients/Chicken%20Shawarma.png"
    },
    {
        "name": "Beef Shawarma",
        "url": "https://www.themealdb.com/images/ingredients/Beef%20Shawarma.png"
    },
    {
        "name": "Tacos",
        "url": "https://www.themealdb.com/images/ingredients/Tacos.png"
    },
    {
        "name": "Burrito",
        "url": "https://www.themealdb.com/images/ingredients/Burrito.png"
    },
    {
        "name": "Quesadilla",
        "url": "https://www.themealdb.com/images/ingredients/Quesadilla.png"
    },
    {
        "name": "Nachos",
        "url": "https://www.themealdb.com/images/ingredients/Nachos.png"
    },
    {
        "name": "Fried Rice",
        "url": "https://www.themealdb.com/images/ingredients/Fried%20Rice.png"
    },
    {
        "name": "Chicken Fried Rice",
        "url": "https://www.themealdb.com/images/ingredients/Chicken%20Fried%20Rice.png"
    },
    {
        "name": "Beef Fried Rice",
        "url": "https://www.themealdb.com/images/ingredients/Beef%20Fried%20Rice.png"
    },
    {
        "name": "Vegetable Fried Rice",
        "url": "https://www.themealdb.com/images/ingredients/Vegetable%20Fried%20Rice.png"
    },
    {
        "name": "Noodles",
        "url": "https://www.themealdb.com/images/ingredients/Noodles.png"
    },
    {
        "name": "Chicken Noodles",
        "url": "https://www.themealdb.com/images/ingredients/Chicken%20Noodles.png"
    },
    {
        "name": "Beef Noodles",
        "url": "https://www.themealdb.com/images/ingredients/Beef%20Noodles.png"
    },
    {
        "name": "Spaghetti",
        "url": "https://www.themealdb.com/images/ingredients/Spaghetti.png"
    },
    {
        "name": "Lasagna",
        "url": "https://www.themealdb.com/images/ingredients/Lasagna.png"
    },
    {
        "name": "Mac and Cheese",
        "url": "https://www.themealdb.com/images/ingredients/Mac%20and%20Cheese.png"
    },
    {
        "name": "Pasta Alfredo",
        "url": "https://www.themealdb.com/images/ingredients/Pasta%20Alfredo.png"
    },
    {
        "name": "Pasta Bolognese",
        "url": "https://www.themealdb.com/images/ingredients/Pasta%20Bolognese.png"
    },
    {
        "name": "Ramen",
        "url": "https://www.themealdb.com/images/ingredients/Ramen.png"
    },
    {
        "name": "Pho",
        "url": "https://www.themealdb.com/images/ingredients/Pho.png"
    },
    {
        "name": "Pad Thai",
        "url": "https://www.themealdb.com/images/ingredients/Pad%20Thai.png"
    },
    {
        "name": "Dumplings",
        "url": "https://www.themealdb.com/images/ingredients/Dumplings.png"
    },
    {
        "name": "Spring Rolls",
        "url": "https://www.themealdb.com/images/ingredients/Spring%20Rolls.png"
    },
    {
        "name": "Dim Sum",
        "url": "https://www.themealdb.com/images/ingredients/Dim%20Sum.png"
    },
    {
        "name": "Pancakes",
        "url": "https://www.themealdb.com/images/ingredients/Pancakes.png"
    },
    {
        "name": "Waffles",
        "url": "https://www.themealdb.com/images/ingredients/Waffles.png"
    },
    {
        "name": "French Toast",
        "url": "https://www.themealdb.com/images/ingredients/French%20Toast.png"
    },
    {
        "name": "Donut",
        "url": "https://www.themealdb.com/images/ingredients/Donut.png"
    },
    {
        "name": "Croissant",
        "url": "https://www.themealdb.com/images/ingredients/Croissant.png"
    },
    {
        "name": "Muffin",
        "url": "https://www.themealdb.com/images/ingredients/Muffin.png"
    },
    {
        "name": "Cupcake",
        "url": "https://www.themealdb.com/images/ingredients/Cupcake.png"
    },
    {
        "name": "Cake",
        "url": "https://www.themealdb.com/images/ingredients/Cake.png"
    },
    {
        "name": "Cheesecake",
        "url": "https://www.themealdb.com/images/ingredients/Cheesecake.png"
    },
    {
        "name": "Brownies",
        "url": "https://www.themealdb.com/images/ingredients/Brownies.png"
    },
    {
        "name": "Ice Cream",
        "url": "https://www.themealdb.com/images/ingredients/Ice%20Cream.png"
    },
    {
        "name": "Chocolate",
        "url": "https://www.themealdb.com/images/ingredients/Chocolate.png"
    },
    {
        "name": "Vegetable Soup",
        "url": "https://www.themealdb.com/images/ingredients/Vegetable%20Soup.png"
    },
    {
        "name": "Chicken Soup",
        "url": "https://www.themealdb.com/images/ingredients/Chicken%20Soup.png"
    },
    {
        "name": "Tomato Soup",
        "url": "https://www.themealdb.com/images/ingredients/Tomato%20Soup.png"
    },
    {
        "name": "Pumpkin Soup",
        "url": "https://www.themealdb.com/images/ingredients/Pumpkin%20Soup.png"
    },
    {
        "name": "Mushroom Soup",
        "url": "https://www.themealdb.com/images/ingredients/Mushroom%20Soup.png"
    },
    {
        "name": "Lentil Soup",
        "url": "https://www.themealdb.com/images/ingredients/Lentil%20Soup.png"
    },
    {
        "name": "Bean Soup",
        "url": "https://www.themealdb.com/images/ingredients/Bean%20Soup.png"
    },
    {
        "name": "Fruit Salad",
        "url": "https://www.themealdb.com/images/ingredients/Fruit%20Salad.png"
    },
    {
        "name": "Vegetable Salad",
        "url": "https://www.themealdb.com/images/ingredients/Vegetable%20Salad.png"
    },
    {
        "name": "Greek Salad",
        "url": "https://www.themealdb.com/images/ingredients/Greek%20Salad.png"
    },
    {
        "name": "Caesar Salad",
        "url": "https://www.themealdb.com/images/ingredients/Caesar%20Salad.png"
    },
    {
        "name": "Chicken Salad",
        "url": "https://www.themealdb.com/images/ingredients/Chicken%20Salad.png"
    },
    {
        "name": "Tuna Salad",
        "url": "https://www.themealdb.com/images/ingredients/Tuna%20Salad.png"
    },
    {
        "name": "Grilled Chicken",
        "url": "https://www.themealdb.com/images/ingredients/Grilled%20Chicken.png"
    },
    {
        "name": "Grilled Fish",
        "url": "https://www.themealdb.com/images/ingredients/Grilled%20Fish.png"
    },
    {
        "name": "Roasted Chicken",
        "url": "https://www.themealdb.com/images/ingredients/Roasted%20Chicken.png"
    },
    {
        "name": "Roasted Vegetables",
        "url": "https://www.themealdb.com/images/ingredients/Roasted%20Vegetables.png"
    },
    {
        "name": "Steamed Vegetables",
        "url": "https://www.themealdb.com/images/ingredients/Steamed%20Vegetables.png"
    },
    {
        "name": "Baked Potatoes",
        "url": "https://www.themealdb.com/images/ingredients/Baked%20Potatoes.png"
    },
    {
        "name": "Injera",
        "url": "https://www.themealdb.com/images/ingredients/Injera.png"
    },
    {
        "name": "Doro Wat",
        "url": "https://www.themealdb.com/images/ingredients/Doro%20Wat.png"
    },
    {
        "name": "Sega Wat",
        "url": "https://www.themealdb.com/images/ingredients/Sega%20Wat.png"
    },
    {
        "name": "Key Wat",
        "url": "https://www.themealdb.com/images/ingredients/Key%20Wat.png"
    },
    {
        "name": "Alicha Wat",
        "url": "https://www.themealdb.com/images/ingredients/Alicha%20Wat.png"
    },
    {
        "name": "Misir Wat",
        "url": "https://www.themealdb.com/images/ingredients/Misir%20Wat.png"
    },
    {
        "name": "Shiro Wat",
        "url": "https://www.themealdb.com/images/ingredients/Shiro%20Wat.png"
    },
    {
        "name": "Atkilt Wat",
        "url": "https://www.themealdb.com/images/ingredients/Atkilt%20Wat.png"
    },
    {
        "name": "Gomen",
        "url": "https://www.themealdb.com/images/ingredients/Gomen.png"
    },
    {
        "name": "Kitfo",
        "url": "https://www.themealdb.com/images/ingredients/Kitfo.png"
    },
    {
        "name": "Dulet",
        "url": "https://www.themealdb.com/images/ingredients/Dulet.png"
    },
    {
        "name": "Tibs",
        "url": "https://www.themealdb.com/images/ingredients/Tibs.png"
    },
    {
        "name": "Sega Tibs",
        "url": "https://www.themealdb.com/images/ingredients/Sega%20Tibs.png"
    },
    {
        "name": "Dere Tibs",
        "url": "https://www.themealdb.com/images/ingredients/Dere%20Tibs.png"
    },
    {
        "name": "Awaze Tibs",
        "url": "https://www.themealdb.com/images/ingredients/Awaze%20Tibs.png"
    },
    {
        "name": "Firfir",
        "url": "https://www.themealdb.com/images/ingredients/Firfir.png"
    },
    {
        "name": "Chechebsa",
        "url": "https://www.themealdb.com/images/ingredients/Chechebsa.png"
    },
    {
        "name": "Genfo",
        "url": "https://www.themealdb.com/images/ingredients/Genfo.png"
    },
    {
        "name": "Kinche",
        "url": "https://www.themealdb.com/images/ingredients/Kinche.png"
    },
    {
        "name": "Fatira",
        "url": "https://www.themealdb.com/images/ingredients/Fatira.png"
    },
    {
        "name": "Ambasha",
        "url": "https://www.themealdb.com/images/ingredients/Ambasha.png"
    },
    {
        "name": "Dabo",
        "url": "https://www.themealdb.com/images/ingredients/Dabo.png"
    },
    {
        "name": "Kita",
        "url": "https://www.themealdb.com/images/ingredients/Kita.png"
    },
    {
        "name": "Himbasha",
        "url": "https://www.themealdb.com/images/ingredients/Himbasha.png"
    },
    {
        "name": "Siljo",
        "url": "https://www.themealdb.com/images/ingredients/Siljo.png"
    },
    {
        "name": "Azifa",
        "url": "https://www.themealdb.com/images/ingredients/Azifa.png"
    },
    {
        "name": "Beyaynetu",
        "url": "https://www.themealdb.com/images/ingredients/Beyaynetu.png"
    },
    {
        "name": "Kurt",
        "url": "https://www.themealdb.com/images/ingredients/Kurt.png"
    },
    {
        "name": "Kikil",
        "url": "https://www.themealdb.com/images/ingredients/Kikil.png"
    },
    {
        "name": "Tihlo",
        "url": "https://www.themealdb.com/images/ingredients/Tihlo.png"
    },
    {
        "name": "Shekla Tibs",
        "url": "https://www.themealdb.com/images/ingredients/Shekla%20Tibs.png"
    },
    {
        "name": "Quanta Firfir",
        "url": "https://www.themealdb.com/images/ingredients/Quanta%20Firfir.png"
    },
    {
        "name": "Gored Gored",
        "url": "https://www.themealdb.com/images/ingredients/Gored%20Gored.png"
    },
    {
        "name": "Green Tea",
        "url": "https://www.themealdb.com/images/ingredients/Green%20Tea.png"
    },
    {
        "name": "Black Tea",
        "url": "https://www.themealdb.com/images/ingredients/Black%20Tea.png"
    },
    {
        "name": "Herbal Tea",
        "url": "https://www.themealdb.com/images/ingredients/Herbal%20Tea.png"
    },
    {
        "name": "Coffee",
        "url": "https://www.themealdb.com/images/ingredients/Coffee.png"
    },
    {
        "name": "Espresso",
        "url": "https://www.themealdb.com/images/ingredients/Espresso.png"
    },
    {
        "name": "Cappuccino",
        "url": "https://www.themealdb.com/images/ingredients/Cappuccino.png"
    },
    {
        "name": "Latte",
        "url": "https://www.themealdb.com/images/ingredients/Latte.png"
    },
    {
        "name": "Milk Tea",
        "url": "https://www.themealdb.com/images/ingredients/Milk%20Tea.png"
    },
    {
        "name": "Apple Juice",
        "url": "https://www.themealdb.com/images/ingredients/Apple%20Juice.png"
    },
    {
        "name": "Orange Juice",
        "url": "https://www.themealdb.com/images/ingredients/Orange%20Juice.png"
    },
    {
        "name": "Pomegranate Juice",
        "url": "https://www.themealdb.com/images/ingredients/Pomegranate%20Juice.png"
    },
    {
        "name": "Carrot Juice",
        "url": "https://www.themealdb.com/images/ingredients/Carrot%20Juice.png"
    },
    {
        "name": "Beet Juice",
        "url": "https://www.themealdb.com/images/ingredients/Beet%20Juice.png"
    },
    {
        "name": "Mango Juice",
        "url": "https://www.themealdb.com/images/ingredients/Mango%20Juice.png"
    },
    {
        "name": "Pineapple Juice",
        "url": "https://www.themealdb.com/images/ingredients/Pineapple%20Juice.png"
    },
    {
        "name": "Smoothie",
        "url": "https://www.themealdb.com/images/ingredients/Smoothie.png"
    },
    {
        "name": "Banana Smoothie",
        "url": "https://www.themealdb.com/images/ingredients/Banana%20Smoothie.png"
    },
    {
        "name": "Strawberry Smoothie",
        "url": "https://www.themealdb.com/images/ingredients/Strawberry%20Smoothie.png"
    },
    {
        "name": "Mango Smoothie",
        "url": "https://www.themealdb.com/images/ingredients/Mango%20Smoothie.png"
    },
    {
        "name": "Avocado Smoothie",
        "url": "https://www.themealdb.com/images/ingredients/Avocado%20Smoothie.png"
    }
];

async function seedImages() {
    console.log('🖼️ Updating images for ' + imageUpdates.length + ' foods...');
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        let count = 0;
        for (const item of imageUpdates) {
            const result = await client.query('UPDATE foods SET image_url = $1 WHERE name = $2 RETURNING food_id', [item.url, item.name]);
            if (result.rows.length > 0) count++;
        }
        await client.query('COMMIT');
        console.log('🎉 Successfully assigned images to ' + count + ' foods!');
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('❌ Failed:', err.message);
    } finally {
        client.release();
        pool.end();
    }
}
seedImages();
