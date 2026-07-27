$(document).ready(function(){

  const MEAL  = "https://www.themealdb.com/api/json/v1/1";
  const DRINK = "https://www.thecocktaildb.com/api/json/v1/1";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hasGSAP = !!(window.gsap && window.ScrollTrigger);

  /* ===================== helpers ===================== */
  function esc(s){ return String(s == null ? "" : s).replace(/"/g, "&quot;"); }
  function spinnerBig(){ return '<div class="spinner-wrap"><div class="spinner"></div></div>'; }
  function normMeal(m){ return { id:m.idMeal, name:m.strMeal, thumb:m.strMealThumb, drink:false }; }
  function normDrink(m){ return { id:m.idDrink, name:m.strDrink, thumb:m.strDrinkThumb, drink:true }; }

  /* ---- favorites (saved in the browser) ---- */
  let favs = [];
  try { favs = JSON.parse(localStorage.getItem("rf_favs") || "[]"); } catch(e){ favs = []; }
  function isFav(id){ return favs.some(f => String(f.id) === String(id)); }
  function saveFavs(){ try { localStorage.setItem("rf_favs", JSON.stringify(favs)); } catch(e){} }
  function toggleFav(item){
    if(isFav(item.id)) favs = favs.filter(f => String(f.id) !== String(item.id));
    else favs.push(item);
    saveFavs();
  }

  function dishCard(m){
    const on = isFav(m.id) ? " on" : "";
    return '<article class="dish-card" data-id="' + m.id + '" data-drink="' + (m.drink ? 1 : 0) +
             '" data-name="' + esc(m.name) + '" data-thumb="' + esc(m.thumb) + '">' +
             '<div class="dish-img"><img src="' + m.thumb + '" alt="' + esc(m.name) + '" loading="lazy">' +
             '<button class="fav-btn' + on + '" aria-label="Save recipe">♥</button></div>' +
             '<span>' + m.name + '</span></article>';
  }
  function renderCards(sel, list, emptyMsg){
    const $t = $(sel);
    if(!list || !list.length){ $t.html('<p class="results-msg">' + (emptyMsg || "Nothing found.") + '</p>'); return; }
    $t.html(list.map(dishCard).join(""));
  }

  /* ===================== ROUTER ===================== */
  let currentView = "home";
  const navbar = document.getElementById("navbar");

  function setNavSolid(){
    if(currentView !== "home" || window.scrollY > 60) navbar.classList.add("scrolled");
    else navbar.classList.remove("scrolled");
  }

  function showView(name){
    const el = document.getElementById("view-" + name);
    if(!el) return;
    currentView = name;
    $(".view").removeClass("active");
    el.classList.add("active");
    window.scrollTo(0, 0);
    setNavSolid();
    $(".nav-btn").removeClass("active");
    $('.nav-btn[data-view="' + name + '"]').addClass("active");
    if(name === "cuisine")    loadCuisines();
    if(name === "categories") loadCategories();
    if(name === "courses")    loadCourses();
    if(name === "favorites")  renderFavorites();
    if(hasGSAP) ScrollTrigger.refresh();
  }

  function renderFavorites(){
    if(!favs.length){
      $("#favoritesGrid").html('<p class="results-msg">No favourites yet — tap the ♥ on any recipe to save it here.</p>');
      return;
    }
    renderCards("#favoritesGrid", favs.slice().reverse());
  }

  function route(v){ showView(v); }

  $(document).on("click", "[data-view]", function(){ route($(this).data("view")); });
  $("#exploreCuisineBtn").click(function(){ route("cuisine"); });
  $("#ingredientLink").click(function(){ route("ingredients"); });
  $("#cuisineBack").click(function(){ route("cuisine"); });
  $("#favLink").click(function(){ route("favorites"); });
  $("#surpriseLink").click(function(){ randomRecipe(); });

  /* random "surprise me" recipe */
  function randomRecipe(){
    $("#modalBody").html(spinnerBig());
    $("#recipeModal").prop("hidden", false);
    $("body").css("overflow", "hidden");
    fetch(MEAL + "/random.php").then(r => r.json()).then(function(d){
      const it = (d.meals || [])[0];
      if(it) renderRecipe(it, false);
      else $("#modalBody").html('<p class="results-msg" style="padding:70px 0">Failed to load.</p>');
    }).catch(function(){ $("#modalBody").html('<p class="results-msg" style="padding:70px 0">Failed to load.</p>'); });
  }

  /* back-to-top button */
  const toTop = document.getElementById("toTop");
  window.addEventListener("scroll", function(){
    if(window.scrollY > 500) toTop.classList.add("show");
    else toTop.classList.remove("show");
  }, { passive:true });
  toTop.addEventListener("click", function(){ window.scrollTo({ top:0, behavior:"smooth" }); });

  window.addEventListener("scroll", setNavSolid, { passive:true });
  setNavSolid();

  /* ===================== RECIPE MODAL ===================== */
  function openRecipe(id, isDrink){
    const base = isDrink ? DRINK : MEAL;
    $("#modalBody").html(spinnerBig());
    $("#recipeModal").prop("hidden", false);
    $("body").css("overflow", "hidden");
    fetch(base + "/lookup.php?i=" + id)
      .then(r => r.json())
      .then(function(d){
        const it = ((d.meals || d.drinks) || [])[0];
        if(!it){ $("#modalBody").html('<p class="results-msg" style="padding:70px 0">Recipe not found.</p>'); return; }
        renderRecipe(it, isDrink);
      })
      .catch(function(){ $("#modalBody").html('<p class="results-msg" style="padding:70px 0">Failed to load recipe.</p>'); });
  }
  function renderRecipe(it, isDrink){
    const id = it.idMeal || it.idDrink;
    const name = it.strMeal || it.strDrink;
    const thumb = it.strMealThumb || it.strDrinkThumb;
    const cat = it.strCategory || "";
    const area = it.strArea || it.strAlcoholic || "";
    let ing = "";
    const max = isDrink ? 15 : 20;
    for(let i=1; i<=max; i++){
      const g = it["strIngredient" + i], me = it["strMeasure" + i];
      if(g && g.trim()) ing += "<li>" + (me && me.trim() ? me.trim() + " — " : "") + g.trim() + "</li>";
    }
    const favOn = isFav(id) ? " on" : "";
    const saveBtn = '<button class="modal-btn save-btn' + favOn + '" data-id="' + id + '" data-name="' + esc(name) +
      '" data-thumb="' + esc(thumb) + '" data-drink="' + (isDrink ? 1 : 0) + '">♥ ' + (isFav(id) ? "Saved" : "Save") + '</button>';
    const yt  = it.strYoutube ? '<a class="modal-btn" href="' + it.strYoutube + '" target="_blank" rel="noopener">▶ Watch video</a>' : "";
    const src = it.strSource  ? '<a class="modal-btn ghost" href="' + it.strSource + '" target="_blank" rel="noopener">🔗 Source</a>' : "";

    $("#modalBody").html(
      '<img class="modal-img" src="' + thumb + '" alt="' + name + '">' +
      '<div class="modal-content"><h2>' + name + '</h2>' +
      '<p class="recipe-meta">' + (cat ? "🍽 " + cat : "") + (area ? " · 🌍 " + area : "") + '</p>' +
      '<div class="modal-actions">' + saveBtn + yt + src + '</div>' +
      '<h4>Ingredients</h4><ul class="ing-list">' + ing + '</ul>' +
      '<h4>Instructions</h4><p class="instr">' + (it.strInstructions || "").trim() + '</p></div>'
    );
    $(".modal-card").scrollTop(0);
  }
  /* save button inside the modal */
  $(document).on("click", ".save-btn", function(){
    const item = { id:$(this).data("id"), name:$(this).data("name"), thumb:$(this).data("thumb"), drink:$(this).data("drink") == 1 };
    toggleFav(item);
    const on = isFav(item.id);
    $(this).toggleClass("on", on).html("♥ " + (on ? "Saved" : "Save"));
    $('.dish-card[data-id="' + item.id + '"] .fav-btn').toggleClass("on", on);
    if(currentView === "favorites") renderFavorites();
  });
  function closeModal(){ $("#recipeModal").prop("hidden", true); $("body").css("overflow", ""); }
  $("#modalClose, #modalBackdrop").click(closeModal);
  $(document).on("keydown", function(e){ if(e.key === "Escape") closeModal(); });
  $(document).on("click", ".dish-card", function(e){
    if($(e.target).closest(".fav-btn").length) return;   // heart handled separately
    openRecipe($(this).data("id"), $(this).data("drink") == 1);
  });

  /* favorite heart on any card */
  $(document).on("click", ".fav-btn", function(e){
    e.stopPropagation();
    const card = $(this).closest(".dish-card");
    const item = { id:card.data("id"), name:card.data("name"), thumb:card.data("thumb"), drink:card.data("drink") == 1 };
    toggleFav(item);
    const on = isFav(item.id);
    $('.dish-card[data-id="' + item.id + '"] .fav-btn').toggleClass("on", on);
    if(currentView === "favorites") renderFavorites();
  });

  /* ===================== HOME : quick search ===================== */
  const $input = $("#searchInput");
  function showResults(){
    $("#results").prop("hidden", false);
    $("html,body").animate({ scrollTop: $("#results").offset().top - 30 }, 550);
  }
  function quickSearch(){
    const q = $input.val().trim();
    if(!q){ $input.trigger("focus"); return; }
    showResults();
    $("#recipeContainer").html(spinnerBig());
    fetch(MEAL + "/search.php?s=" + encodeURIComponent(q))
      .then(r => r.json())
      .then(function(d){
        if(d.meals) renderCards("#recipeContainer", d.meals.map(normMeal));
        else fetch(MEAL + "/filter.php?i=" + encodeURIComponent(q.replace(/\s+/g, "_")))
          .then(r => r.json())
          .then(function(d2){
            renderCards("#recipeContainer", (d2.meals || []).slice(0,15).map(normMeal), "😔 No recipes found for “" + q + "”.");
          });
      })
      .catch(function(){ $("#recipeContainer").html('<p class="results-msg">Unable to fetch recipes.</p>'); });
  }
  $("#searchBtn").click(quickSearch);
  $input.on("keypress", function(e){ if(e.which === 13) quickSearch(); });

  /* ===================== HOME : trending (real dishes) ===================== */
  fetch(MEAL + "/filter.php?c=Vegetarian").then(r => r.json())
    .then(d => renderCards("#vegCarousel", (d.meals || []).slice(0,10).map(normMeal)));
  fetch(MEAL + "/filter.php?c=Chicken").then(r => r.json())
    .then(d => renderCards("#nonvegCarousel", (d.meals || []).slice(0,10).map(normMeal)));

  $(".carousel-wrap").each(function(){
    const $track = $(this).find(".carousel");
    const step = 280;
    $(this).find(".arrow.next").click(function(){ $track.animate({ scrollLeft: $track.scrollLeft() + step }, 320); });
    $(this).find(".arrow.prev").click(function(){ $track.animate({ scrollLeft: $track.scrollLeft() - step }, 320); });
  });

  /* ===================== SEARCH BY INGREDIENTS ===================== */
  let ingList = [];
  function renderChips(){
    $("#ingChips").html(ingList.map(x => '<span class="chip" data-ing="' + x + '">' + x + '</span>').join(""));
  }
  function addIngredient(){
    const v = $("#ingInput").val().trim().toLowerCase();
    if(v && ingList.indexOf(v) === -1){ ingList.push(v); renderChips(); }
    $("#ingInput").val("").focus();
  }
  $("#ingAddBtn").click(addIngredient);
  $("#ingInput").on("keypress", function(e){ if(e.which === 13){ e.preventDefault(); addIngredient(); } });
  $(document).on("click", ".chip", function(){
    const x = $(this).data("ing");
    ingList = ingList.filter(i => i !== String(x));
    renderChips();
  });
  $("#ingFindBtn").click(function(){
    if(!ingList.length){ $("#ingInput").focus(); return; }
    const $r = $("#ingredientResults");
    $r.html(spinnerBig());
    Promise.all(ingList.map(function(ing){
      return fetch(MEAL + "/filter.php?i=" + encodeURIComponent(ing.replace(/\s+/g, "_")))
        .then(r => r.json()).then(d => d.meals || []).catch(() => []);
    })).then(function(sets){
      const map = {};
      sets.forEach(function(meals){
        meals.forEach(function(m){
          if(!map[m.idMeal]) map[m.idMeal] = { id:m.idMeal, name:m.strMeal, thumb:m.strMealThumb, drink:false, count:0 };
          map[m.idMeal].count++;
        });
      });
      const arr = Object.keys(map).map(k => map[k]).sort((a,b) => b.count - a.count).slice(0, 18);
      renderCards("#ingredientResults", arr, "😔 No matching recipes. Try different ingredients.");
    });
  });

  /* ===================== EXPLORE BY CUISINE ===================== */
  const CUISINES = [
    { name:"Mexican", area:"Mexican" }, { name:"Japanese", area:"Japanese" },
    { name:"Chinese", area:"Chinese" }, { name:"Italian", area:"Italian" },
    { name:"Thai", area:"Thai" }, { name:"Spanish", area:"Spanish" },
    { name:"Greek", area:"Greek" }, { name:"British", area:"British" },
    { name:"Turkish", area:"Turkish" }, { name:"Moroccan", area:"Moroccan" }
  ];
  let cuisinesLoaded = false;
  function loadCuisines(){
    if(cuisinesLoaded) return; cuisinesLoaded = true;
    const $wrap = $("#cuisineCards");
    $wrap.html(CUISINES.map(c =>
      '<div class="cuisine-card" data-area="' + c.area + '" data-name="' + c.name + '">' +
        '<img alt="' + c.name + '"><div class="label">' + c.name + '</div></div>'
    ).join(""));
    CUISINES.forEach(function(c){
      fetch(MEAL + "/filter.php?a=" + c.area).then(r => r.json()).then(function(d){
        const meals = d.meals || [];
        if(meals[0]) $wrap.find('.cuisine-card[data-area="' + c.area + '"] img').attr("src", meals[0].strMealThumb);
      });
    });
  }

  let cuisineDishData = [];
  function showCuisineDishes(area, name){
    showView("cuisine-dishes");
    $("#cuisineTitle").text(name + " Dishes");
    $("#cuisineSearch").val("");
    $("#cuisineDishes").html(spinnerBig());
    fetch(MEAL + "/filter.php?a=" + area).then(r => r.json()).then(function(d){
      cuisineDishData = (d.meals || []).map(normMeal);
      renderCards("#cuisineDishes", cuisineDishData);
    });
  }
  $(document).on("click", ".cuisine-card", function(){ showCuisineDishes($(this).data("area"), $(this).data("name")); });
  $("#cuisineSearch").on("input", function(){
    const q = $(this).val().toLowerCase();
    renderCards("#cuisineDishes", cuisineDishData.filter(m => m.name.toLowerCase().indexOf(q) !== -1), "No dishes match.");
  });

  /* ===================== CATEGORIES ===================== */
  const CATS = [
    { name:"Seafood", type:"meal", q:"Seafood" },
    { name:"Desserts", type:"meal", q:"Dessert" },
    { name:"Breakfast", type:"meal", q:"Breakfast" },
    { name:"Vegetarian", type:"meal", q:"Vegetarian" },
    { name:"Cocktails & Drinks", type:"drink", q:"Cocktail" }
  ];
  let catsLoaded = false;
  function loadCategories(){
    if(catsLoaded) return; catsLoaded = true;
    const $wrap = $("#categorySections"); $wrap.html("");
    CATS.forEach(function(c, idx){
      const gid = "catgrid-" + idx;
      $wrap.append('<div class="cat-section"><h2 class="cat-title">' + c.name + '</h2>' +
                   '<div class="card-grid" id="' + gid + '">' + spinnerBig() + '</div></div>');
      const url = c.type === "drink" ? DRINK + "/filter.php?c=" + c.q : MEAL + "/filter.php?c=" + c.q;
      fetch(url).then(r => r.json()).then(function(d){
        const raw = (d.meals || d.drinks || []).slice(0, 8);
        const items = raw.map(m => c.type === "drink" ? normDrink(m) : normMeal(m));
        renderCards("#" + gid, items);
      }).catch(function(){ $("#" + gid).html('<p class="results-msg">Failed to load.</p>'); });
    });
  }

  /* ===================== ONLINE COURSES ===================== */
  const COURSES = [
    { title:"Baking Fundamentals", level:"Beginner", dur:"4h 20m",
      desc:"Master breads, cakes and pastries from scratch — doughs, proofing, and the science of a perfect bake.",
      img:"https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=70" },
    { title:"Knife Skills 101", level:"Beginner", dur:"1h 45m",
      desc:"Chop, dice and julienne like a pro. Learn safe grips, speed techniques and how to keep your blades razor-sharp.",
      img:"https://images.unsplash.com/photo-1466637574441-749b8f19452f?auto=format&fit=crop&w=800&q=70" },
    { title:"Italian Pasta Masterclass", level:"Intermediate", dur:"3h 10m",
      desc:"Make fresh pasta by hand and pair it with authentic sauces — from silky carbonara to slow-cooked ragù.",
      img:"https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=800&q=70" },
    { title:"Healthy Meal Prep", level:"All levels", dur:"2h 30m",
      desc:"Plan and batch-cook balanced meals for the whole week — nutrition basics, portioning and smart storage.",
      img:"https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=70" },
    { title:"The Art of Plating", level:"Advanced", dur:"2h 05m",
      desc:"Turn everyday dishes into restaurant-worthy plates with composition, colour, sauces and garnish techniques.",
      img:"https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=70" },
    { title:"Cocktails & Mixology", level:"Beginner", dur:"1h 55m",
      desc:"Shake and stir classic cocktails at home — balancing flavours, essential tools and beautiful garnishes.",
      img:"https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&w=800&q=70" }
  ];
  let coursesLoaded = false;
  function loadCourses(){
    if(coursesLoaded) return; coursesLoaded = true;
    $("#coursesGrid").html(COURSES.map(function(c){
      const yt = encodeURIComponent(c.title + " cooking course");
      return '<article class="course-card">' +
        '<div class="course-thumb" data-yt="' + yt + '"><img src="' + c.img + '" alt="' + c.title + '" loading="lazy"><span class="play"></span></div>' +
        '<div class="course-body"><h3>' + c.title + '</h3>' +
        '<p class="course-desc">' + c.desc + '</p>' +
        '<div class="course-meta"><span>⏱ ' + c.dur + '</span><span>🎓 ' + c.level + '</span></div>' +
        '<button class="pill-btn watch" data-yt="' + yt + '">▶ Watch course</button></div></article>';
    }).join(""));
  }
  $(document).on("click", ".course-thumb, .watch", function(){
    const q = $(this).data("yt");
    if(q) window.open("https://www.youtube.com/results?search_query=" + q, "_blank", "noopener");
  });

  /* ===================== LOGIN ===================== */
  $("#loginForm").on("submit", function(e){
    e.preventDefault();
    const email = $("#loginEmail").val().trim();
    const pass = $("#loginPass").val();
    const $msg = $("#loginMsg");
    if(!email || !pass){ $msg.text("Please enter your email and password."); return; }
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ $msg.text("Please enter a valid email address."); return; }
    $msg.text("Welcome back, " + email.split("@")[0] + "! 🎉  (demo login — no account yet)");
    this.reset();
  });
  $("#signupBtn").click(function(){ $("#loginMsg").text("Sign-up is coming soon — stay tuned! ✨"); });

  $("#feedbackBtn").click(function(){ $(this).text("Thanks for your feedback! 💛").prop("disabled", true); });

  /* ===================== PREMIUM HOME ANIMATIONS (GSAP) ===================== */
  document.querySelectorAll(".pill-btn, .big-btn").forEach(function(btn){
    btn.addEventListener("mousemove", function(e){
      const r = btn.getBoundingClientRect();
      btn.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 100) + "%");
      btn.style.setProperty("--my", ((e.clientY - r.top) / r.height * 100) + "%");
    });
  });

  if(hasGSAP && !reduceMotion){
    gsap.registerPlugin(ScrollTrigger);

    function fadeUp(target, opts){
      opts = opts || {};
      gsap.from(target, {
        opacity:0, y: opts.y != null ? opts.y : 42, duration: opts.d || 1,
        ease:"power3.out", stagger: opts.stagger || 0,
        scrollTrigger:{ trigger: opts.trigger || target, start: opts.start || "top 86%" }
      });
    }

    gsap.set(".hero-inner > *", { opacity:0, y:34 });
    gsap.timeline({ defaults:{ ease:"power3.out" }, delay:0.15 })
      .from("#heroBg", { scale:1.08, autoAlpha:0, duration:1.6 })
      .to(".hero-inner > *", { opacity:1, y:0, duration:0.9, stagger:0.14 }, "-=1.05");

    const pc = document.getElementById("heroParticles");
    if(pc){
      for(let i=0; i<18; i++){
        const p = document.createElement("div");
        p.className = "particle";
        const size = gsap.utils.random(4,10);
        p.style.width = size + "px"; p.style.height = size + "px";
        p.style.left = gsap.utils.random(3,97) + "%"; p.style.top = gsap.utils.random(12,92) + "%";
        pc.appendChild(p);
        gsap.to(p, { opacity: gsap.utils.random(0.15,0.5), duration:1.5, delay: gsap.utils.random(0,3) });
        gsap.to(p, { y: gsap.utils.random(-45,-95), x: "+=" + gsap.utils.random(-25,25),
          duration: gsap.utils.random(7,13), repeat:-1, yoyo:true, ease:"sine.inOut", delay: gsap.utils.random(0,4) });
      }
    }

    const hero = document.querySelector(".hero");
    const bg = document.getElementById("heroBg");
    if(hero && bg && window.matchMedia("(pointer:fine)").matches){
      const qx = gsap.quickTo(bg, "x", { duration:0.9, ease:"power3" });
      const qy = gsap.quickTo(bg, "y", { duration:0.9, ease:"power3" });
      hero.addEventListener("mousemove", function(e){
        const r = hero.getBoundingClientRect();
        qx(((e.clientX - r.left) / r.width  - 0.5) * -26);
        qy(((e.clientY - r.top)  / r.height - 0.5) * -26);
      });
      hero.addEventListener("mouseleave", function(){ qx(0); qy(0); });
    }

    gsap.utils.toArray("#view-home .section-title").forEach(el => fadeUp(el));
    fadeUp(".cuisine-text", { trigger:".cuisine-inner" });
    fadeUp(".cuisine-media", { trigger:".cuisine-inner", y:60 });
    gsap.utils.toArray(".cat-btn").forEach(el => fadeUp(el, { y:24 }));
    fadeUp(".feedback-strip", { y:30 });
    gsap.fromTo("#view-home .cuisine-media img", { scale:1.08 }, {
      scale:1, duration:1.4, ease:"power3.out",
      scrollTrigger:{ trigger:".cuisine-media", start:"top 92%" }
    });

    window.addEventListener("load", function(){ ScrollTrigger.refresh(); });
  }

});
