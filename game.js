
var Module;

if (typeof Module === 'undefined') Module = eval('(function() { try { return Module || {} } catch(e) { return {} } })()');

if (!Module.expectedDataFileDownloads) {
  Module.expectedDataFileDownloads = 0;
  Module.finishedDataFileDownloads = 0;
}
Module.expectedDataFileDownloads++;
(function() {
 var loadPackage = function(metadata) {

  var PACKAGE_PATH;
  if (typeof window === 'object') {
    PACKAGE_PATH = window['encodeURIComponent'](window.location.pathname.toString().substring(0, window.location.pathname.toString().lastIndexOf('/')) + '/');
  } else if (typeof location !== 'undefined') {
      // worker
      PACKAGE_PATH = encodeURIComponent(location.pathname.toString().substring(0, location.pathname.toString().lastIndexOf('/')) + '/');
    } else {
      throw 'using preloaded data can only be done on a web page or in a web worker';
    }
    var PACKAGE_NAME = 'game.data';
    var REMOTE_PACKAGE_BASE = 'game.data';
    if (typeof Module['locateFilePackage'] === 'function' && !Module['locateFile']) {
      Module['locateFile'] = Module['locateFilePackage'];
      Module.printErr('warning: you defined Module.locateFilePackage, that has been renamed to Module.locateFile (using your locateFilePackage for now)');
    }
    var REMOTE_PACKAGE_NAME = typeof Module['locateFile'] === 'function' ?
    Module['locateFile'](REMOTE_PACKAGE_BASE) :
    ((Module['filePackagePrefixURL'] || '') + REMOTE_PACKAGE_BASE);

    var REMOTE_PACKAGE_SIZE = metadata.remote_package_size;
    var PACKAGE_UUID = metadata.package_uuid;

    function fetchRemotePackage(packageName, packageSize, callback, errback) {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', packageName, true);
      xhr.responseType = 'arraybuffer';
      xhr.onprogress = function(event) {
        var url = packageName;
        var size = packageSize;
        if (event.total) size = event.total;
        if (event.loaded) {
          if (!xhr.addedTotal) {
            xhr.addedTotal = true;
            if (!Module.dataFileDownloads) Module.dataFileDownloads = {};
            Module.dataFileDownloads[url] = {
              loaded: event.loaded,
              total: size
            };
          } else {
            Module.dataFileDownloads[url].loaded = event.loaded;
          }
          var total = 0;
          var loaded = 0;
          var num = 0;
          for (var download in Module.dataFileDownloads) {
            var data = Module.dataFileDownloads[download];
            total += data.total;
            loaded += data.loaded;
            num++;
          }
          total = Math.ceil(total * Module.expectedDataFileDownloads/num);
          if (Module['setStatus']) Module['setStatus']('Downloading data... (' + loaded + '/' + total + ')');
        } else if (!Module.dataFileDownloads) {
          if (Module['setStatus']) Module['setStatus']('Downloading data...');
        }
      };
      xhr.onerror = function(event) {
        throw new Error("NetworkError for: " + packageName);
      }
      xhr.onload = function(event) {
        if (xhr.status == 200 || xhr.status == 304 || xhr.status == 206 || (xhr.status == 0 && xhr.response)) { // file URLs can return 0
          var packageData = xhr.response;
          callback(packageData);
        } else {
          throw new Error(xhr.statusText + " : " + xhr.responseURL);
        }
      };
      xhr.send(null);
    };

    function handleError(error) {
      console.error('package error:', error);
    };

    function runWithFS() {

      function assert(check, msg) {
        if (!check) throw msg + new Error().stack;
      }
      Module['FS_createPath']("/", "assets", true, true);
      Module['FS_createPath']("/assets", "fonts", true, true);
      Module['FS_createPath']("/", "data", true, true);
      Module['FS_createPath']("/data", "contracts", true, true);
      Module['FS_createPath']("/data", "customers", true, true);
      Module['FS_createPath']("/data", "economy", true, true);
      Module['FS_createPath']("/data", "furniture", true, true);
      Module['FS_createPath']("/data", "items", true, true);
      Module['FS_createPath']("/data", "life", true, true);
      Module['FS_createPath']("/data", "localization", true, true);
      Module['FS_createPath']("/data", "rooms", true, true);
      Module['FS_createPath']("/data", "upgrades", true, true);
      Module['FS_createPath']("/", "src", true, true);
      Module['FS_createPath']("/src", "audio", true, true);
      Module['FS_createPath']("/src", "core", true, true);
      Module['FS_createPath']("/src", "rendering", true, true);
      Module['FS_createPath']("/src", "scenes", true, true);
      Module['FS_createPath']("/src", "systems", true, true);
      Module['FS_createPath']("/src", "ui", true, true);
      Module['FS_createPath']("/src", "utils", true, true);

      function DataRequest(start, end, crunched, audio) {
        this.start = start;
        this.end = end;
        this.crunched = crunched;
        this.audio = audio;
      }
      DataRequest.prototype = {
        requests: {},
        open: function(mode, name) {
          this.name = name;
          this.requests[name] = this;
          Module['addRunDependency']('fp ' + this.name);
        },
        send: function() {},
        onload: function() {
          var byteArray = this.byteArray.subarray(this.start, this.end);

          this.finish(byteArray);

        },
        finish: function(byteArray) {
          var that = this;

        Module['FS_createDataFile'](this.name, null, byteArray, true, true, true); // canOwn this data in the filesystem, it is a slide into the heap that will never change
        Module['removeRunDependency']('fp ' + that.name);

        this.requests[this.name] = null;
      }
    };

    var files = metadata.files;
    for (i = 0; i < files.length; ++i) {
      new DataRequest(files[i].start, files[i].end, files[i].crunched, files[i].audio).open('GET', files[i].filename);
    }


    var indexedDB; try { indexedDB = window.indexedDB || window.mozIndexedDB || window.webkitIndexedDB || window.msIndexedDB; } catch (e) { indexedDB = undefined; }
    var IDB_RO = "readonly";
    var IDB_RW = "readwrite";
    var DB_NAME = "EM_PRELOAD_CACHE";
    var DB_VERSION = 1;
    var METADATA_STORE_NAME = 'METADATA';
    var PACKAGE_STORE_NAME = 'PACKAGES';
    function openDatabase(callback, errback) {
      try {
        var openRequest = indexedDB.open(DB_NAME, DB_VERSION);
      } catch (e) {
        return errback(e);
      }
      openRequest.onupgradeneeded = function(event) {
        var db = event.target.result;

        if(db.objectStoreNames.contains(PACKAGE_STORE_NAME)) {
          db.deleteObjectStore(PACKAGE_STORE_NAME);
        }
        var packages = db.createObjectStore(PACKAGE_STORE_NAME);

        if(db.objectStoreNames.contains(METADATA_STORE_NAME)) {
          db.deleteObjectStore(METADATA_STORE_NAME);
        }
        var metadata = db.createObjectStore(METADATA_STORE_NAME);
      };
      openRequest.onsuccess = function(event) {
        var db = event.target.result;
        callback(db);
      };
      openRequest.onerror = function(error) {
        errback(error);
      };
    };

    /* Check if there's a cached package, and if so whether it's the latest available */
    function checkCachedPackage(db, packageName, callback, errback) {
      var transaction = db.transaction([METADATA_STORE_NAME], IDB_RO);
      var metadata = transaction.objectStore(METADATA_STORE_NAME);

      var getRequest = metadata.get("metadata/" + packageName);
      getRequest.onsuccess = function(event) {
        var result = event.target.result;
        if (!result) {
          return callback(false);
        } else {
          return callback(PACKAGE_UUID === result.uuid);
        }
      };
      getRequest.onerror = function(error) {
        errback(error);
      };
    };

    function fetchCachedPackage(db, packageName, callback, errback) {
      var transaction = db.transaction([PACKAGE_STORE_NAME], IDB_RO);
      var packages = transaction.objectStore(PACKAGE_STORE_NAME);

      var getRequest = packages.get("package/" + packageName);
      getRequest.onsuccess = function(event) {
        var result = event.target.result;
        callback(result);
      };
      getRequest.onerror = function(error) {
        errback(error);
      };
    };

    function cacheRemotePackage(db, packageName, packageData, packageMeta, callback, errback) {
      var transaction_packages = db.transaction([PACKAGE_STORE_NAME], IDB_RW);
      var packages = transaction_packages.objectStore(PACKAGE_STORE_NAME);

      var putPackageRequest = packages.put(packageData, "package/" + packageName);
      putPackageRequest.onsuccess = function(event) {
        var transaction_metadata = db.transaction([METADATA_STORE_NAME], IDB_RW);
        var metadata = transaction_metadata.objectStore(METADATA_STORE_NAME);
        var putMetadataRequest = metadata.put(packageMeta, "metadata/" + packageName);
        putMetadataRequest.onsuccess = function(event) {
          callback(packageData);
        };
        putMetadataRequest.onerror = function(error) {
          errback(error);
        };
      };
      putPackageRequest.onerror = function(error) {
        errback(error);
      };
    };

    function processPackageData(arrayBuffer) {
      Module.finishedDataFileDownloads++;
      assert(arrayBuffer, 'Loading data file failed.');
      assert(arrayBuffer instanceof ArrayBuffer, 'bad input to processPackageData');
      var byteArray = new Uint8Array(arrayBuffer);
      var curr;

        // copy the entire loaded file into a spot in the heap. Files will refer to slices in that. They cannot be freed though
        // (we may be allocating before malloc is ready, during startup).
        if (Module['SPLIT_MEMORY']) Module.printErr('warning: you should run the file packager with --no-heap-copy when SPLIT_MEMORY is used, otherwise copying into the heap may fail due to the splitting');
        var ptr = Module['getMemory'](byteArray.length);
        Module['HEAPU8'].set(byteArray, ptr);
        DataRequest.prototype.byteArray = Module['HEAPU8'].subarray(ptr, ptr+byteArray.length);

        var files = metadata.files;
        for (i = 0; i < files.length; ++i) {
          DataRequest.prototype.requests[files[i].filename].onload();
        }
        Module['removeRunDependency']('datafile_game.data');

      };
      Module['addRunDependency']('datafile_game.data');

      if (!Module.preloadResults) Module.preloadResults = {};

      function preloadFallback(error) {
        console.error(error);
        console.error('falling back to default preload behavior');
        fetchRemotePackage(REMOTE_PACKAGE_NAME, REMOTE_PACKAGE_SIZE, processPackageData, handleError);
      };

      openDatabase(
        function(db) {
          checkCachedPackage(db, PACKAGE_PATH + PACKAGE_NAME,
            function(useCached) {
              Module.preloadResults[PACKAGE_NAME] = {fromCache: useCached};
              if (useCached) {
                console.info('loading ' + PACKAGE_NAME + ' from cache');
                fetchCachedPackage(db, PACKAGE_PATH + PACKAGE_NAME, processPackageData, preloadFallback);
              } else {
                console.info('loading ' + PACKAGE_NAME + ' from remote');
                fetchRemotePackage(REMOTE_PACKAGE_NAME, REMOTE_PACKAGE_SIZE,
                  function(packageData) {
                    cacheRemotePackage(db, PACKAGE_PATH + PACKAGE_NAME, packageData, {uuid:PACKAGE_UUID}, processPackageData,
                      function(error) {
                        console.error(error);
                        processPackageData(packageData);
                      });
                  }
                  , preloadFallback);
              }
            }
            , preloadFallback);
        }
        , preloadFallback);

      if (Module['setStatus']) Module['setStatus']('Downloading...');

    }
    if (Module['calledRun']) {
      runWithFS();
    } else {
      if (!Module['preRun']) Module['preRun'] = [];
      Module["preRun"].push(runWithFS); // FS is not initialized yet, wait for it
    }

  }
  loadPackage({"package_uuid":"5d3fd77d-33f7-47c7-8ab9-ddbb9883df18","remote_package_size":10367008,"files":[{"filename":"/assets/fonts/NotoSansKR-Bold.otf","crunched":0,"start":0,"end":4816044,"audio":false},{"filename":"/assets/fonts/NotoSansKR-Regular.otf","crunched":0,"start":4816044,"end":9460792,"audio":false},{"filename":"/assets/fonts/OFL.txt","crunched":0,"start":9460792,"end":9465298,"audio":false},{"filename":"/conf.lua","crunched":0,"start":9465298,"end":9466619,"audio":false},{"filename":"/data/contracts/contracts.lua","crunched":0,"start":9466619,"end":9482643,"audio":false},{"filename":"/data/contracts/master.lua","crunched":0,"start":9482643,"end":9490516,"audio":false},{"filename":"/data/customers/customers.lua","crunched":0,"start":9490516,"end":9491808,"audio":false},{"filename":"/data/economy/economy.lua","crunched":0,"start":9491808,"end":9493003,"audio":false},{"filename":"/data/furniture/furniture.lua","crunched":0,"start":9493003,"end":9505915,"audio":false},{"filename":"/data/items/collection.lua","crunched":0,"start":9505915,"end":9507060,"audio":false},{"filename":"/data/items/items.lua","crunched":0,"start":9507060,"end":9522678,"audio":false},{"filename":"/data/life/routines.lua","crunched":0,"start":9522678,"end":9526053,"audio":false},{"filename":"/data/life/usage.lua","crunched":0,"start":9526053,"end":9532093,"audio":false},{"filename":"/data/localization/en.lua","crunched":0,"start":9532093,"end":9565687,"audio":false},{"filename":"/data/localization/ko.lua","crunched":0,"start":9565687,"end":9603506,"audio":false},{"filename":"/data/rooms/home_player.lua","crunched":0,"start":9603506,"end":9605250,"audio":false},{"filename":"/data/rooms/index.lua","crunched":0,"start":9605250,"end":9605428,"audio":false},{"filename":"/data/rooms/master_rooms.lua","crunched":0,"start":9605428,"end":9615987,"audio":false},{"filename":"/data/rooms/room_juno.lua","crunched":0,"start":9615987,"end":9620783,"audio":false},{"filename":"/data/rooms/room_oksun.lua","crunched":0,"start":9620783,"end":9624528,"audio":false},{"filename":"/data/rooms/studio_mina.lua","crunched":0,"start":9624528,"end":9629801,"audio":false},{"filename":"/data/rooms/studio_seoyeon.lua","crunched":0,"start":9629801,"end":9634103,"audio":false},{"filename":"/data/rooms/templates.lua","crunched":0,"start":9634103,"end":9640013,"audio":false},{"filename":"/data/upgrades/tools.lua","crunched":0,"start":9640013,"end":9641403,"audio":false},{"filename":"/main.lua","crunched":0,"start":9641403,"end":9642450,"audio":false},{"filename":"/src/audio/synth.lua","crunched":0,"start":9642450,"end":9660433,"audio":false},{"filename":"/src/config.lua","crunched":0,"start":9660433,"end":9660988,"audio":false},{"filename":"/src/core/asset_manager.lua","crunched":0,"start":9660988,"end":9665392,"audio":false},{"filename":"/src/core/audio_manager.lua","crunched":0,"start":9665392,"end":9671418,"audio":false},{"filename":"/src/core/camera.lua","crunched":0,"start":9671418,"end":9678168,"audio":false},{"filename":"/src/core/event_bus.lua","crunched":0,"start":9678168,"end":9678749,"audio":false},{"filename":"/src/core/game.lua","crunched":0,"start":9678749,"end":9693349,"audio":false},{"filename":"/src/core/gamepad.lua","crunched":0,"start":9693349,"end":9698667,"audio":false},{"filename":"/src/core/input_manager.lua","crunched":0,"start":9698667,"end":9706882,"audio":false},{"filename":"/src/core/localization.lua","crunched":0,"start":9706882,"end":9709945,"audio":false},{"filename":"/src/core/save_manager.lua","crunched":0,"start":9709945,"end":9713650,"audio":false},{"filename":"/src/core/scene_manager.lua","crunched":0,"start":9713650,"end":9716792,"audio":false},{"filename":"/src/core/settings_manager.lua","crunched":0,"start":9716792,"end":9718194,"audio":false},{"filename":"/src/core/tween.lua","crunched":0,"start":9718194,"end":9719573,"audio":false},{"filename":"/src/core/viewport.lua","crunched":0,"start":9719573,"end":9721133,"audio":false},{"filename":"/src/core/web_window.lua","crunched":0,"start":9721133,"end":9723071,"audio":false},{"filename":"/src/rendering/color_marks.lua","crunched":0,"start":9723071,"end":9724915,"audio":false},{"filename":"/src/rendering/furniture_art.lua","crunched":0,"start":9724915,"end":9739491,"audio":false},{"filename":"/src/rendering/iso_draw.lua","crunched":0,"start":9739491,"end":9747760,"audio":false},{"filename":"/src/rendering/iso_furniture.lua","crunched":0,"start":9747760,"end":9786474,"audio":false},{"filename":"/src/rendering/iso_items.lua","crunched":0,"start":9786474,"end":9822911,"audio":false},{"filename":"/src/rendering/iso_person.lua","crunched":0,"start":9822911,"end":9844271,"audio":false},{"filename":"/src/rendering/iso_room.lua","crunched":0,"start":9844271,"end":9878365,"audio":false},{"filename":"/src/rendering/item_art.lua","crunched":0,"start":9878365,"end":9914438,"audio":false},{"filename":"/src/rendering/item_sprites.lua","crunched":0,"start":9914438,"end":9917566,"audio":false},{"filename":"/src/rendering/painter.lua","crunched":0,"start":9917566,"end":9922585,"audio":false},{"filename":"/src/rendering/palette.lua","crunched":0,"start":9922585,"end":9927057,"audio":false},{"filename":"/src/rendering/room_art.lua","crunched":0,"start":9927057,"end":9932774,"audio":false},{"filename":"/src/rendering/room_renderer.lua","crunched":0,"start":9932774,"end":9952591,"audio":false},{"filename":"/src/rendering/ui_art.lua","crunched":0,"start":9952591,"end":9963808,"audio":false},{"filename":"/src/scenes/board_scene.lua","crunched":0,"start":9963808,"end":9978182,"audio":false},{"filename":"/src/scenes/collection_scene.lua","crunched":0,"start":9978182,"end":9981108,"audio":false},{"filename":"/src/scenes/credits_scene.lua","crunched":0,"start":9981108,"end":9982756,"audio":false},{"filename":"/src/scenes/result_scene.lua","crunched":0,"start":9982756,"end":9992392,"audio":false},{"filename":"/src/scenes/room_scene.lua","crunched":0,"start":9992392,"end":10071908,"audio":false},{"filename":"/src/scenes/shop_scene.lua","crunched":0,"start":10071908,"end":10077496,"audio":false},{"filename":"/src/scenes/title_scene.lua","crunched":0,"start":10077496,"end":10083217,"audio":false},{"filename":"/src/systems/actions.lua","crunched":0,"start":10083217,"end":10092953,"audio":false},{"filename":"/src/systems/catalog_system.lua","crunched":0,"start":10092953,"end":10096518,"audio":false},{"filename":"/src/systems/collection_system.lua","crunched":0,"start":10096518,"end":10097150,"audio":false},{"filename":"/src/systems/content.lua","crunched":0,"start":10097150,"end":10099629,"audio":false},{"filename":"/src/systems/contract_system.lua","crunched":0,"start":10099629,"end":10106889,"audio":false},{"filename":"/src/systems/hint_system.lua","crunched":0,"start":10106889,"end":10109208,"audio":false},{"filename":"/src/systems/home_system.lua","crunched":0,"start":10109208,"end":10111407,"audio":false},{"filename":"/src/systems/interaction_system.lua","crunched":0,"start":10111407,"end":10113949,"audio":false},{"filename":"/src/systems/life_map.lua","crunched":0,"start":10113949,"end":10121351,"audio":false},{"filename":"/src/systems/life_player.lua","crunched":0,"start":10121351,"end":10130134,"audio":false},{"filename":"/src/systems/life_sim.lua","crunched":0,"start":10130134,"end":10173032,"audio":false},{"filename":"/src/systems/master_system.lua","crunched":0,"start":10173032,"end":10177387,"audio":false},{"filename":"/src/systems/objective_system.lua","crunched":0,"start":10177387,"end":10187522,"audio":false},{"filename":"/src/systems/placement_system.lua","crunched":0,"start":10187522,"end":10203357,"audio":false},{"filename":"/src/systems/procedural_generator.lua","crunched":0,"start":10203357,"end":10215509,"audio":false},{"filename":"/src/systems/progression_system.lua","crunched":0,"start":10215509,"end":10219056,"audio":false},{"filename":"/src/systems/puzzle_validator.lua","crunched":0,"start":10219056,"end":10236843,"audio":false},{"filename":"/src/systems/reward_system.lua","crunched":0,"start":10236843,"end":10239635,"audio":false},{"filename":"/src/systems/room_layout.lua","crunched":0,"start":10239635,"end":10248151,"audio":false},{"filename":"/src/systems/tutorial_system.lua","crunched":0,"start":10248151,"end":10250683,"audio":false},{"filename":"/src/systems/undo_redo_system.lua","crunched":0,"start":10250683,"end":10252048,"audio":false},{"filename":"/src/systems/world.lua","crunched":0,"start":10252048,"end":10270244,"audio":false},{"filename":"/src/ui/catalog_overlay.lua","crunched":0,"start":10270244,"end":10275976,"audio":false},{"filename":"/src/ui/confirm_overlay.lua","crunched":0,"start":10275976,"end":10277687,"audio":false},{"filename":"/src/ui/life_preview.lua","crunched":0,"start":10277687,"end":10300391,"audio":false},{"filename":"/src/ui/objective_panel.lua","crunched":0,"start":10300391,"end":10305186,"audio":false},{"filename":"/src/ui/pad_cursor.lua","crunched":0,"start":10305186,"end":10306579,"audio":false},{"filename":"/src/ui/settings_overlay.lua","crunched":0,"start":10306579,"end":10317427,"audio":false},{"filename":"/src/ui/storage_panel.lua","crunched":0,"start":10317427,"end":10328651,"audio":false},{"filename":"/src/ui/ui.lua","crunched":0,"start":10328651,"end":10338301,"audio":false},{"filename":"/src/utils/bit_fallback.lua","crunched":0,"start":10338301,"end":10339540,"audio":false},{"filename":"/src/utils/color_vision.lua","crunched":0,"start":10339540,"end":10342110,"audio":false},{"filename":"/src/utils/grid_utils.lua","crunched":0,"start":10342110,"end":10344826,"audio":false},{"filename":"/src/utils/iso.lua","crunched":0,"start":10344826,"end":10350700,"audio":false},{"filename":"/src/utils/math_utils.lua","crunched":0,"start":10350700,"end":10352002,"audio":false},{"filename":"/src/utils/pathfinding.lua","crunched":0,"start":10352002,"end":10355795,"audio":false},{"filename":"/src/utils/random_utils.lua","crunched":0,"start":10355795,"end":10357823,"audio":false},{"filename":"/src/utils/serialization.lua","crunched":0,"start":10357823,"end":10364987,"audio":false},{"filename":"/src/utils/table_utils.lua","crunched":0,"start":10364987,"end":10367008,"audio":false}]});

})();
