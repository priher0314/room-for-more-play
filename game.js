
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
  loadPackage({"package_uuid":"1c0c4122-83b5-4234-9738-9b21d070e0a0","remote_package_size":9976336,"files":[{"filename":"/assets/fonts/NotoSansKR-Bold.otf","crunched":0,"start":0,"end":4816044,"audio":false},{"filename":"/assets/fonts/NotoSansKR-Regular.otf","crunched":0,"start":4816044,"end":9460792,"audio":false},{"filename":"/assets/fonts/OFL.txt","crunched":0,"start":9460792,"end":9465298,"audio":false},{"filename":"/conf.lua","crunched":0,"start":9465298,"end":9466357,"audio":false},{"filename":"/data/contracts/contracts.lua","crunched":0,"start":9466357,"end":9473119,"audio":false},{"filename":"/data/customers/customers.lua","crunched":0,"start":9473119,"end":9474097,"audio":false},{"filename":"/data/economy/economy.lua","crunched":0,"start":9474097,"end":9475292,"audio":false},{"filename":"/data/furniture/furniture.lua","crunched":0,"start":9475292,"end":9481950,"audio":false},{"filename":"/data/items/collection.lua","crunched":0,"start":9481950,"end":9482915,"audio":false},{"filename":"/data/items/items.lua","crunched":0,"start":9482915,"end":9497484,"audio":false},{"filename":"/data/localization/en.lua","crunched":0,"start":9497484,"end":9519489,"audio":false},{"filename":"/data/localization/ko.lua","crunched":0,"start":9519489,"end":9544417,"audio":false},{"filename":"/data/rooms/home_player.lua","crunched":0,"start":9544417,"end":9545845,"audio":false},{"filename":"/data/rooms/index.lua","crunched":0,"start":9545845,"end":9545989,"audio":false},{"filename":"/data/rooms/room_juno.lua","crunched":0,"start":9545989,"end":9550269,"audio":false},{"filename":"/data/rooms/studio_mina.lua","crunched":0,"start":9550269,"end":9555188,"audio":false},{"filename":"/data/rooms/studio_seoyeon.lua","crunched":0,"start":9555188,"end":9559067,"audio":false},{"filename":"/data/rooms/templates.lua","crunched":0,"start":9559067,"end":9563859,"audio":false},{"filename":"/data/upgrades/tools.lua","crunched":0,"start":9563859,"end":9565249,"audio":false},{"filename":"/main.lua","crunched":0,"start":9565249,"end":9566296,"audio":false},{"filename":"/src/audio/synth.lua","crunched":0,"start":9566296,"end":9583296,"audio":false},{"filename":"/src/config.lua","crunched":0,"start":9583296,"end":9583851,"audio":false},{"filename":"/src/core/asset_manager.lua","crunched":0,"start":9583851,"end":9588255,"audio":false},{"filename":"/src/core/audio_manager.lua","crunched":0,"start":9588255,"end":9594281,"audio":false},{"filename":"/src/core/camera.lua","crunched":0,"start":9594281,"end":9597265,"audio":false},{"filename":"/src/core/event_bus.lua","crunched":0,"start":9597265,"end":9597846,"audio":false},{"filename":"/src/core/game.lua","crunched":0,"start":9597846,"end":9611110,"audio":false},{"filename":"/src/core/input_manager.lua","crunched":0,"start":9611110,"end":9617942,"audio":false},{"filename":"/src/core/localization.lua","crunched":0,"start":9617942,"end":9619069,"audio":false},{"filename":"/src/core/save_manager.lua","crunched":0,"start":9619069,"end":9622774,"audio":false},{"filename":"/src/core/scene_manager.lua","crunched":0,"start":9622774,"end":9625892,"audio":false},{"filename":"/src/core/settings_manager.lua","crunched":0,"start":9625892,"end":9627210,"audio":false},{"filename":"/src/core/tween.lua","crunched":0,"start":9627210,"end":9628589,"audio":false},{"filename":"/src/core/viewport.lua","crunched":0,"start":9628589,"end":9629862,"audio":false},{"filename":"/src/rendering/furniture_art.lua","crunched":0,"start":9629862,"end":9644438,"audio":false},{"filename":"/src/rendering/item_art.lua","crunched":0,"start":9644438,"end":9677177,"audio":false},{"filename":"/src/rendering/item_sprites.lua","crunched":0,"start":9677177,"end":9679945,"audio":false},{"filename":"/src/rendering/painter.lua","crunched":0,"start":9679945,"end":9684964,"audio":false},{"filename":"/src/rendering/palette.lua","crunched":0,"start":9684964,"end":9689074,"audio":false},{"filename":"/src/rendering/room_art.lua","crunched":0,"start":9689074,"end":9694791,"audio":false},{"filename":"/src/rendering/room_renderer.lua","crunched":0,"start":9694791,"end":9707107,"audio":false},{"filename":"/src/rendering/ui_art.lua","crunched":0,"start":9707107,"end":9716792,"audio":false},{"filename":"/src/scenes/board_scene.lua","crunched":0,"start":9716792,"end":9727500,"audio":false},{"filename":"/src/scenes/collection_scene.lua","crunched":0,"start":9727500,"end":9730252,"audio":false},{"filename":"/src/scenes/credits_scene.lua","crunched":0,"start":9730252,"end":9731900,"audio":false},{"filename":"/src/scenes/result_scene.lua","crunched":0,"start":9731900,"end":9740685,"audio":false},{"filename":"/src/scenes/room_scene.lua","crunched":0,"start":9740685,"end":9805508,"audio":false},{"filename":"/src/scenes/shop_scene.lua","crunched":0,"start":9805508,"end":9811096,"audio":false},{"filename":"/src/scenes/title_scene.lua","crunched":0,"start":9811096,"end":9815283,"audio":false},{"filename":"/src/systems/actions.lua","crunched":0,"start":9815283,"end":9823766,"audio":false},{"filename":"/src/systems/collection_system.lua","crunched":0,"start":9823766,"end":9824398,"audio":false},{"filename":"/src/systems/content.lua","crunched":0,"start":9824398,"end":9825974,"audio":false},{"filename":"/src/systems/contract_system.lua","crunched":0,"start":9825974,"end":9832638,"audio":false},{"filename":"/src/systems/hint_system.lua","crunched":0,"start":9832638,"end":9834843,"audio":false},{"filename":"/src/systems/home_system.lua","crunched":0,"start":9834843,"end":9836904,"audio":false},{"filename":"/src/systems/interaction_system.lua","crunched":0,"start":9836904,"end":9839446,"audio":false},{"filename":"/src/systems/objective_system.lua","crunched":0,"start":9839446,"end":9847841,"audio":false},{"filename":"/src/systems/placement_system.lua","crunched":0,"start":9847841,"end":9863347,"audio":false},{"filename":"/src/systems/procedural_generator.lua","crunched":0,"start":9863347,"end":9875425,"audio":false},{"filename":"/src/systems/progression_system.lua","crunched":0,"start":9875425,"end":9878741,"audio":false},{"filename":"/src/systems/puzzle_validator.lua","crunched":0,"start":9878741,"end":9894853,"audio":false},{"filename":"/src/systems/reward_system.lua","crunched":0,"start":9894853,"end":9897467,"audio":false},{"filename":"/src/systems/room_layout.lua","crunched":0,"start":9897467,"end":9902349,"audio":false},{"filename":"/src/systems/tutorial_system.lua","crunched":0,"start":9902349,"end":9904881,"audio":false},{"filename":"/src/systems/undo_redo_system.lua","crunched":0,"start":9904881,"end":9906246,"audio":false},{"filename":"/src/systems/world.lua","crunched":0,"start":9906246,"end":9922601,"audio":false},{"filename":"/src/ui/confirm_overlay.lua","crunched":0,"start":9922601,"end":9924312,"audio":false},{"filename":"/src/ui/objective_panel.lua","crunched":0,"start":9924312,"end":9929107,"audio":false},{"filename":"/src/ui/settings_overlay.lua","crunched":0,"start":9929107,"end":9939401,"audio":false},{"filename":"/src/ui/storage_panel.lua","crunched":0,"start":9939401,"end":9950355,"audio":false},{"filename":"/src/ui/ui.lua","crunched":0,"start":9950355,"end":9959866,"audio":false},{"filename":"/src/utils/bit_fallback.lua","crunched":0,"start":9959866,"end":9961105,"audio":false},{"filename":"/src/utils/grid_utils.lua","crunched":0,"start":9961105,"end":9963821,"audio":false},{"filename":"/src/utils/math_utils.lua","crunched":0,"start":9963821,"end":9965123,"audio":false},{"filename":"/src/utils/random_utils.lua","crunched":0,"start":9965123,"end":9967151,"audio":false},{"filename":"/src/utils/serialization.lua","crunched":0,"start":9967151,"end":9974315,"audio":false},{"filename":"/src/utils/table_utils.lua","crunched":0,"start":9974315,"end":9976336,"audio":false}]});

})();
